import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Download, Trash2, RefreshCw, Edit2, Check, X } from 'lucide-react';
import html2canvas from 'html2canvas';
import { PhotoData } from '../types';
import { generatePhotoCaption } from '../services/geminiService';

interface PhotoCardProps {
  photo: PhotoData;
  onDelete: (id: string) => void;
  onUpdateCaption: (id: string, newCaption: string) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
  browserLang: string;
}

const PhotoCard: React.FC<PhotoCardProps> = ({ photo, onDelete, onUpdateCaption, onDragEnd, browserLang }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(photo.caption);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Format Date
  const dateStr = new Date(photo.timestamp).toLocaleDateString(browserLang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cardRef.current) {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: null,
        ignoreElements: (element) => element.classList.contains('photo-tools'),
      });
      
      const link = document.createElement('a');
      link.download = `bao-retro-${photo.timestamp}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  const handleRegenerate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRegenerating(true);
    const newCaption = await generatePhotoCaption({
      imageBase64: photo.imageUrl,
      language: browserLang
    });
    onUpdateCaption(photo.id, newCaption);
    setEditText(newCaption);
    setIsRegenerating(false);
  };

  const saveEdit = () => {
    onUpdateCaption(photo.id, editText);
    setIsEditing(false);
  };

  const cancelEdit = () => {
    setEditText(photo.caption);
    setIsEditing(false);
  };

  // Development animation effect
  const blurAmount = photo.status === 'developing' ? 20 : 0;

  return (
    <motion.div
      ref={cardRef}
      initial={{ x: photo.x, y: photo.y, rotate: 0, scale: 0.8, opacity: 0 }}
      animate={{ 
        x: photo.x, 
        y: photo.y, 
        rotate: photo.rotation, 
        scale: 1, 
        opacity: 1,
        filter: `blur(0px)` 
      }}
      drag
      dragMomentum={false}
      onDragEnd={(_, info) => {
        onDragEnd(photo.id, photo.x + info.offset.x, photo.y + info.offset.y);
      }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      className="absolute flex flex-col items-center bg-white shadow-xl cursor-grab active:cursor-grabbing select-none"
      style={{
        width: '240px',
        padding: '16px 16px 40px 16px', // Classic Polaroid padding
        boxShadow: '2px 4px 15px rgba(0,0,0,0.3)',
        zIndex: isHovered ? 50 : 10, // Bring to front on hover
      }}
    >
      {/* Top Toolbar (Download/Delete) */}
      {isHovered && !isEditing && (
        <div className="photo-tools absolute -top-4 flex gap-2 bg-black/80 rounded-full px-3 py-1 backdrop-blur-sm transition-opacity z-50">
          <button onPointerDown={(e) => e.stopPropagation()} onClick={handleDownload} className="text-white hover:text-blue-300 p-1" title="Download">
            <Download size={16} />
          </button>
          <button onPointerDown={(e) => e.stopPropagation()} onClick={() => onDelete(photo.id)} className="text-white hover:text-red-400 p-1" title="Delete">
            <Trash2 size={16} />
          </button>
        </div>
      )}

      {/* Photo Area */}
      <div className="w-full relative overflow-hidden bg-gray-100 aspect-[3/4]">
        <motion.img
          src={photo.imageUrl}
          alt="Memory"
          draggable={false} // Disable native drag to allow card dragging
          className="w-full h-full object-cover pointer-events-none md:pointer-events-auto"
          style={{ pointerEvents: 'none' }} // Ensure dragging works on the image area by ignoring internal mouse events
          initial={{ filter: 'blur(10px) grayscale(100%)' }}
          animate={{ 
            filter: photo.status === 'developed' ? 'blur(0px) grayscale(0%)' : 'blur(10px) grayscale(100%)'
          }}
          transition={{ duration: 3, ease: "easeOut" }}
        />
        {/* Glossy overlay effect */}
        <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent pointer-events-none mix-blend-overlay"></div>
      </div>

      {/* Caption Area */}
      <div className="w-full mt-4 px-1 relative">
        {isEditing ? (
          <div className="flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full font-handwritten text-xl text-gray-900 bg-gray-50 border-b border-gray-300 focus:outline-none p-1 resize-none"
              rows={2}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button onClick={cancelEdit} className="text-red-500 hover:bg-red-50 rounded p-1"><X size={16} /></button>
              <button onClick={saveEdit} className="text-green-600 hover:bg-green-50 rounded p-1"><Check size={16} /></button>
            </div>
          </div>
        ) : (
          <div className="relative min-h-[3rem]">
            <div className="flex justify-between items-end text-gray-400 text-xs font-sans mb-1 select-none">
              <span>{dateStr}</span>
            </div>
            <p 
              className="font-handwritten text-2xl text-gray-800 leading-6 text-center break-words cursor-text"
              onDoubleClick={() => setIsEditing(true)}
            >
              {photo.caption || (isRegenerating ? "Thinking..." : "...")}
            </p>
            
            {/* Side Controls (Edit/Regenerate) - Visible on Card Hover */}
            {isHovered && (
              <div className="photo-tools absolute -right-16 top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col gap-2 z-50">
                <button 
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setIsEditing(true)}
                  className="bg-white p-2 rounded-full shadow-md hover:bg-gray-50 text-gray-700 transition-transform hover:scale-110"
                  title="Edit Text"
                >
                  <Edit2 size={18} />
                </button>
                <button 
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={handleRegenerate}
                  disabled={isRegenerating}
                  className={`bg-white p-2 rounded-full shadow-md hover:bg-gray-50 text-gray-700 transition-transform hover:scale-110 ${isRegenerating ? 'cursor-wait' : ''}`}
                  title="Regenerate Caption"
                >
                  <RefreshCw size={18} className={isRegenerating ? "animate-spin text-blue-500" : ""} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default PhotoCard;