import React from 'react';
import { Button } from '../ui/Button';

export type PodcastCardProps = {
  title: string;
  description: string;
  duration: string;
  imgSrc: string;
  audioUrl?: string;
  className?: string;
};

export function PodcastCard({ title, description, duration, imgSrc, audioUrl, className = '' }: PodcastCardProps) {
  return (
    <div className={`content-stretch flex flex-col h-full items-start justify-start overflow-clip relative shrink-0 border border-neutral-200 rounded-6 p-4 shadow-sm hover:shadow-md transition-shadow bg-white ${className}`}>
      <div className="flex gap-4 w-full">
        {/* Thumbnail */}
        <div className="bg-neutral-100 h-24 w-24 overflow-clip relative rounded-md shrink-0">
          <div className="absolute inset-0">
            <img alt={title} className="absolute inset-0 max-w-none object-cover pointer-events-none size-full" src={imgSrc} />
          </div>
        </div>
        
        {/* Info */}
        <div className="flex flex-col flex-grow justify-between">
          <div>
            <h3 className="font-inter font-bold text-lg text-neutral-1000 leading-tight">
              {title}
            </h3>
            <p className="font-inter font-normal text-sm text-neutral-600 mt-1 line-clamp-2">
              {description}
            </p>
          </div>
          <div className="text-xs font-semibold text-neutral-500 mt-2">
            Duración: {duration}
          </div>
        </div>
      </div>
      
      {/* Action / Player */}
      <div className="mt-4 w-full flex items-center justify-between">
        {audioUrl && audioUrl !== '#' ? (
          <audio controls className="w-full h-10" src={audioUrl}>
            Tu navegador no soporta el elemento de audio.
          </audio>
        ) : (
          <Button variant="solid" size="lg" className="w-full">Escuchar</Button>
        )}
      </div>
    </div>
  );
}
