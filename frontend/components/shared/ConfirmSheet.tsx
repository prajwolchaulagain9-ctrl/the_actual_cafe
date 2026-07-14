'use client';
import BottomSheet from './BottomSheet';

interface ConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  dangerActionLabel: string;
  onConfirm: () => void;
  cancelLabel?: string;
}

export default function ConfirmSheet({
  isOpen, onClose, title, description, dangerActionLabel, onConfirm, cancelLabel = "Cancel"
}: ConfirmSheetProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <div className="flex flex-col pt-4">
        <h3 className="font-fraunces text-xl font-bold text-ink text-center mb-2">{title}</h3>
        <p className="text-ink-soft text-center text-sm mb-8">{description}</p>
        
        <div className="flex flex-col gap-3">
          <button 
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="w-full bg-crimson text-white font-bold text-base py-4 rounded-xl active:bg-crimson-light active:text-crimson transition-colors"
          >
            {dangerActionLabel}
          </button>
          <button 
            onClick={onClose}
            className="w-full text-ink-soft font-bold text-base py-4 rounded-xl hover:bg-paper-dark active:bg-paper-dark transition-colors"
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
