import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Info } from 'lucide-react';
import PhotoCard from './components/PhotoCard';
import { PhotoData } from './types';
import { generatePhotoCaption } from './services/geminiService';

// Sound utility
const playShutterSound = () => {
  const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContext) return;
  
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1200, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
  
  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
};

const App: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [isFlash, setIsFlash] = useState(false);
  
  // Determine browser language
  const browserLang = navigator.language || 'en-US';

  // Fixed Camera Positioning Constants
  const CAMERA_CONTAINER_WIDTH = 450;
  const CAMERA_CONTAINER_HEIGHT = 450;
  const CAMERA_LEFT = 64;
  const CAMERA_BOTTOM = 64;

  useEffect(() => {
    // Initialize Camera
    const startCamera = async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'user', width: { ideal: 720 } }, 
          audio: false 
        });
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        alert("Please allow camera access to use the Retro Camera.");
      }
    };

    startCamera();
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, []);

  const takePhoto = async () => {
    if (!videoRef.current) return;

    playShutterSound();
    setIsFlash(true);
    setTimeout(() => setIsFlash(false), 150);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    // Crop to 3:4 ratio
    const size = Math.min(video.videoWidth, video.videoHeight);
    const width = size * 0.75; 
    const height = size;
    
    canvas.width = 480; // High res for polaroid
    canvas.height = 640; // 3:4

    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Draw center crop
      const sx = (video.videoWidth - width) / 2;
      const sy = (video.videoHeight - height) / 2;
      
      // Flip horizontally for mirror effect
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      
      ctx.drawImage(video, sx, sy, width, height, 0, 0, canvas.width, canvas.height);
      
      const imageUrl = canvas.toDataURL('image/webp', 0.9);
      
      // Calculate initial position: Center of Camera Container, slightly down
      // We want the card to "eject" from the top of the camera body.
      // Camera is fixed at Bottom-Left. 
      // Ejection slot is roughly top-middle of the camera image.
      
      // Camera container top in window coords:
      const containerTop = window.innerHeight - CAMERA_BOTTOM - CAMERA_CONTAINER_HEIGHT;
      const containerLeft = CAMERA_LEFT;
      
      // Start position (Hidden inside camera)
      const startX = containerLeft + (CAMERA_CONTAINER_WIDTH / 2) - 120; // 120 is half of card width (240)
      const startY = containerTop + 50; // Just behind the top edge

      // Ejected position (Sticking out top)
      const ejectedY = containerTop - 200; 

      const newPhoto: PhotoData = {
        id: Date.now().toString(),
        imageUrl,
        caption: '',
        timestamp: Date.now(),
        status: 'developing',
        x: startX,
        y: startY,
        rotation: (Math.random() * 6) - 3 // Slight random rotation
      };

      // 1. Add to list immediately
      setPhotos(prev => [...prev, newPhoto]);

      // 2. Generate AI Caption
      generatePhotoCaption({ imageBase64: imageUrl, language: browserLang }).then(caption => {
        setPhotos(current => current.map(p => 
          p.id === newPhoto.id ? { ...p, caption } : p
        ));
      });

      // 3. "Develop" the photo after a few seconds
      setTimeout(() => {
        setPhotos(current => current.map(p => 
          p.id === newPhoto.id ? { ...p, status: 'developed' } : p
        ));
      }, 3500);

      // 4. Animate ejection (Update Y coordinate)
      // We do this by updating state to trigger Framer Motion animation
      setTimeout(() => {
         setPhotos(current => current.map(p => 
          p.id === newPhoto.id ? { ...p, y: ejectedY } : p
        ));
      }, 100);
    }
  };

  const handleDelete = (id: string) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  const handleUpdateCaption = (id: string, newCaption: string) => {
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, caption: newCaption } : p));
  };

  const handleDragEnd = (id: string, x: number, y: number) => {
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, x, y } : p));
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      
      {/* Header */}
      <div className="absolute top-8 left-0 right-0 text-center z-10 pointer-events-none">
        <h1 className="font-handwritten text-5xl text-gray-800 drop-shadow-md">Bao Retro Camera</h1>
      </div>

      {/* Instructions */}
      <div className="fixed bottom-8 right-8 z-10 text-right max-w-xs font-handwritten text-xl text-gray-600 bg-white/80 p-4 rounded-lg shadow-sm backdrop-blur-sm border border-gray-200">
        <div className="flex items-center justify-end gap-2 mb-2 text-gray-800">
          <Info size={20} />
          <span className="font-bold">Instructions</span>
        </div>
        <ul className="list-disc list-inside space-y-1">
          <li>Click the round button to snap.</li>
          <li>Wait for the photo to eject & develop.</li>
          <li>Drag photos to the wall.</li>
          <li>Hover text to edit or regenerate AI caption.</li>
        </ul>
      </div>

      {/* Ejection Layer (Behind Camera Body but in front of background) */}
      {/* We render photos here. They are absolute positioned on screen, so z-index manages depth */}
      <div className="fixed inset-0 pointer-events-none z-0">
         {/* This layer is just logical space, items are absolute */}
      </div>

      {/* Photo Wall (Render all photos) */}
      {/* Photos that are 'developing' and just ejected need lower Z-index than camera, 
          but once dragged (or developed), they can be higher or managed by hover. 
          Actually, to simulate "coming out of camera", we need a z-index trick.
      */}
      <div className="absolute inset-0 z-10 w-full h-full">
        <AnimatePresence>
          {photos.map(photo => (
            <div 
              key={photo.id} 
              className="absolute"
              style={{ 
                // If it's near the camera start position, it should be behind the camera body (z-20)
                // Camera Body is Z-20.
                // So ejection needs Z-10.
                // Once dragged away, Z-20+ is fine.
                // We'll default to Z-10, and onHover/Drag bring to Z-50.
                zIndex: 15 
              }}
            >
              <PhotoCard 
                photo={photo} 
                onDelete={handleDelete}
                onUpdateCaption={handleUpdateCaption}
                onDragEnd={handleDragEnd}
                browserLang={browserLang}
              />
            </div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Camera Container */}
      <div 
        className="fixed"
        style={{
          width: `${CAMERA_CONTAINER_WIDTH}px`,
          height: `${CAMERA_CONTAINER_HEIGHT}px`,
          bottom: `${CAMERA_BOTTOM}px`,
          left: `${CAMERA_LEFT}px`,
          zIndex: 20 // Camera Body Layer
        }}
      >
        {/* Background Image */}
        <img 
          src="https://s.baoyu.io/images/retro-camera.webp" 
          alt="Retro Camera" 
          className="absolute bottom-0 left-0 w-full h-full object-contain select-none pointer-events-none drop-shadow-2xl"
        />

        {/* Flash Overlay */}
        {isFlash && (
          <div className="absolute inset-0 bg-white mix-blend-hard-light opacity-50 rounded-full z-50 animate-pulse" />
        )}

        {/* Viewfinder (Video Feed) */}
        {/* CSS: bottom: 32%; left: 62%; transform: translateX(-50%); width: 27%; height: 27%; border-radius: 50%; */}
        <div 
          className="absolute overflow-hidden rounded-full border-4 border-gray-800/50 shadow-inner bg-black"
          style={{
            bottom: '32%',
            left: '62%',
            transform: 'translateX(-50%)',
            width: '27%',
            height: '27%',
            zIndex: 30
          }}
        >
          <video 
            ref={videoRef}
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover transform scale-x-[-1]" // Mirror effect
          />
          {/* Lens reflection effect */}
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-transparent rounded-full pointer-events-none" />
        </div>

        {/* Shutter Button (Invisible Click Area) */}
        {/* CSS: bottom: 40%; left: 18%; width: 11%; height: 11%; */}
        <button
          onClick={takePhoto}
          className="absolute rounded-full cursor-pointer hover:bg-white/10 active:bg-black/20 transition-colors"
          style={{
            bottom: '40%',
            left: '18%',
            width: '11%',
            height: '11%',
            zIndex: 30
          }}
          title="Take Photo"
          aria-label="Take Photo"
        />
      </div>
    </div>
  );
};

export default App;
