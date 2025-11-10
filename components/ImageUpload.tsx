import React, { useState, useCallback } from 'react';
import { UploadIcon, XIcon } from './Icons';

interface CharacterImage {
  name: string;
  image: string;
}

interface ImageUploadProps {
  label: string;
  maxFiles: number;
  onFilesChange: (data: CharacterImage[] | string[]) => void;
  required?: boolean;
  withNames?: boolean;
}

const ImageUpload: React.FC<ImageUploadProps> = ({ label, maxFiles, onFilesChange, required, withNames = false }) => {
  const [filesData, setFilesData] = useState<CharacterImage[]>([]);

  const handleFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).slice(0, maxFiles);
    const base64Promises: Promise<string>[] = [];

    files.forEach((file: File) => {
      const reader = new FileReader();
      base64Promises.push(new Promise((resolve) => {
        reader.onloadend = () => {
          resolve(reader.result as string);
        };
        reader.readAsDataURL(file);
      }));
    });

    Promise.all(base64Promises).then(base64Images => {
      if (withNames) {
        const newData = base64Images.map(img => ({ name: '', image: img }));
        setFilesData(newData);
        onFilesChange(newData);
      } else {
        setFilesData(base64Images.map(img => ({ name: '', image: img }))) // internal state still uses object for simplicity
        onFilesChange(base64Images);
      }
    });
  }, [maxFiles, onFilesChange, withNames]);
  
  const removeImage = (indexToRemove: number) => {
    const updatedData = filesData.filter((_, index) => index !== indexToRemove);
    setFilesData(updatedData);
    if (withNames) {
      onFilesChange(updatedData);
    } else {
      onFilesChange(updatedData.map(d => d.image));
    }
  };
  
  const handleNameChange = (indexToUpdate: number, newName: string) => {
    const updatedData = filesData.map((item, index) => 
      index === indexToUpdate ? { ...item, name: newName } : item
    );
    setFilesData(updatedData);
    onFilesChange(updatedData); // Always pass the full object array up
  };

  return (
    <div>
      <label className="block text-sm font-medium text-text-muted mb-2">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-border border-dashed rounded-xl">
        <div className="space-y-1 text-center">
          <UploadIcon />
          <div className="flex text-sm text-gray-400">
            <label
              htmlFor={`file-upload-${label.replace(/\s+/g, '-')}`}
              className="relative cursor-pointer bg-surface rounded-md font-medium text-primary hover:text-primary-hover focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-surface focus-within:ring-primary"
            >
              <span>Upload files</span>
              <input 
                id={`file-upload-${label.replace(/\s+/g, '-')}`}
                name={`file-upload-${label.replace(/\s+/g, '-')}`}
                type="file" 
                className="sr-only" 
                accept="image/*"
                multiple 
                onChange={handleFileChange}
              />
            </label>
            <p className="pl-1">or drag and drop</p>
          </div>
          <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
        </div>
      </div>
      {filesData.length > 0 && (
        <div className={`mt-4 grid gap-4 ${withNames ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {filesData.map((data, index) => (
            <div key={index} className="space-y-2">
              <div className="relative group">
                <img src={data.image} alt={`Preview ${index}`} className="h-24 w-full object-cover rounded-lg" />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 bg-black bg-opacity-60 rounded-full p-1 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Remove image"
                >
                  <XIcon />
                </button>
              </div>
              {withNames && (
                <input
                  type="text"
                  placeholder="Character Name*"
                  value={data.name}
                  onChange={(e) => handleNameChange(index, e.target.value)}
                  className="w-full bg-bkg border border-border rounded-lg p-2 text-sm text-text-main focus:ring-1 focus:ring-primary"
                  required
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ImageUpload;