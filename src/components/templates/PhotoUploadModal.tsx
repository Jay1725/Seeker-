import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload, ZoomIn } from 'lucide-react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StatusBanner } from '../ui/StatusBanner';

interface PhotoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPhotoUrl?: string;
  onSavePhoto: (dataUrl: string) => void;
  onRemovePhoto: () => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export function PhotoUploadModal({
  isOpen,
  onClose,
  currentPhotoUrl,
  onSavePhoto,
  onRemovePhoto,
}: PhotoUploadModalProps) {
  const [sourceUrl, setSourceUrl] = useState<string>(currentPhotoUrl ?? '');
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSourceUrl(currentPhotoUrl ?? '');
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setError(null);
    }
  }, [isOpen, currentPhotoUrl]);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError('Unsupported image format. Please choose a JPEG, PNG, or WebP photograph.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError('Image exceeds 5 MB. Please choose a smaller photograph.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.onerror = () => setError('Unable to load the selected image.');
    reader.readAsDataURL(file);
  };

  const handleApplyCrop = () => {
    if (!sourceUrl || !imgRef.current) return;
    setSaving(true);
    setError(null);

    try {
      const img = imgRef.current;
      const canvas = document.createElement('canvas');
      const outputSize = 320;
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Unable to initialize image cropper.');
      }

      const natW = img.naturalWidth || outputSize;
      const natH = img.naturalHeight || outputSize;
      const minDim = Math.min(natW, natH);
      const cropSize = minDim / zoom;

      const maxShiftX = (natW - cropSize) / 2;
      const maxShiftY = (natH - cropSize) / 2;

      const sx = Math.max(
        0,
        Math.min(natW - cropSize, (natW - cropSize) / 2 - (offsetX / 100) * maxShiftX)
      );
      const sy = Math.max(
        0,
        Math.min(natH - cropSize, (natH - cropSize) / 2 - (offsetY / 100) * maxShiftY)
      );

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outputSize, outputSize);
      ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, outputSize, outputSize);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      onSavePhoto(compressedDataUrl);
      onClose();
    } catch {
      setError('Unable to crop this photograph. Please try uploading a local image file.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Profile Photograph"
      description="Adding a photograph is optional. Expectations vary by country, industry, and employer."
      footer={
        <>
          {currentPhotoUrl && (
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => {
                onRemovePhoto();
                onClose();
              }}
            >
              Remove photo
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!sourceUrl || saving}
            isLoading={saving}
            onClick={handleApplyCrop}
          >
            Apply Photograph
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <StatusBanner tone="error" title="Upload error" description={error} />}

        <div className="flex flex-col items-center gap-4">
          <div className="relative h-48 w-48 rounded-xl border border-[#E3E8EF] bg-[#F3F5F8] overflow-hidden flex items-center justify-center">
            {sourceUrl ? (
              <img
                ref={imgRef}
                src={sourceUrl}
                alt="Photograph crop preview"
                style={{
                  transform: `scale(${zoom}) translate(${offsetX * 0.25}%, ${offsetY * 0.25}%)`,
                }}
                className="h-full w-full object-cover select-none"
              />
            ) : (
              <div className="text-center px-4 text-xs text-[#6B7280] space-y-2">
                <ImagePlus className="h-8 w-8 mx-auto text-[#94A3B8]" />
                <p>No photograph uploaded</p>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="hidden"
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => fileInputRef.current?.click()}
          >
            {sourceUrl ? 'Replace photograph' : 'Upload photograph (JPG, PNG, WebP)'}
          </Button>
        </div>

        {sourceUrl && (
          <div className="space-y-3 border-t border-[#E3E8EF] pt-4 text-xs">
            <div>
              <label className="flex items-center justify-between font-medium text-[#172536] mb-1">
                <span className="inline-flex items-center gap-1.5">
                  <ZoomIn className="h-3.5 w-3.5 text-[#34577D]" />
                  Zoom
                </span>
                <span className="font-mono tabular-nums text-[#6B7280]">
                  {zoom.toFixed(1)}x
                </span>
              </label>
              <input
                type="range"
                min={1}
                max={2.4}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-[#142B4A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#172536] mb-1">
                  Horizontal position
                </label>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetX}
                  onChange={(e) => setOffsetX(Number(e.target.value))}
                  className="w-full accent-[#142B4A]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#172536] mb-1">
                  Vertical position
                </label>
                <input
                  type="range"
                  min={-100}
                  max={100}
                  step={5}
                  value={offsetY}
                  onChange={(e) => setOffsetY(Number(e.target.value))}
                  className="w-full accent-[#142B4A]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
