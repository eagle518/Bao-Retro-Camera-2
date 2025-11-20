export interface PhotoData {
  id: string;
  imageUrl: string;
  caption: string;
  timestamp: number;
  status: 'developing' | 'developed';
  x: number;
  y: number;
  rotation: number;
}

export interface CaptionRequest {
  imageBase64: string;
  language: string;
}
