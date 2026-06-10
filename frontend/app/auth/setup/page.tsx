'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import zxcvbn from 'zxcvbn';

export default function SetupPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Mock staff lookup
  const staffName = "Bikash Tamang";

  const score = password ? zxcvbn(password).score : 0; // 0-4
  
  const getStrengthColor = () => {
    switch(score) {
      case 0:
      case 1: return 'bg-crimson';
      case 2: return 'bg-turmeric';
      case 3: return 'bg-saffron';
      case 4: return 'bg-forest';
      default: return 'bg-border';
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) return; // Normally show error
    
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      router.push('/auth/login');
    }, 1500);
  };

  return (
    <div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">
      <h2 className="font-jakarta text-[22px] font-bold text-ink mb-1 text-center">Set Your Password</h2>
      <p className="text-center text-ink-soft text-sm mb-6">
        Welcome, <span className="font-semibold text-ink">{staffName}</span>
      </p>

      <form onSubmit={handleSetup} className="space-y-4">
        <div className="relative">
          <input 
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
            className="w-full h-[52px] px-4 pr-12 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
          <button 
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink transition-colors"
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

        {password && (
          <div className="flex gap-1 h-1.5 w-full mt-2">
            {[0, 1, 2, 3].map((level) => (
              <div 
                key={level} 
                className={`flex-1 rounded-full transition-colors ${score > level || (score === 0 && level === 0) ? getStrengthColor() : 'bg-paper-dark'}`} 
              />
            ))}
          </div>
        )}

        <div>
          <input 
            type={showPassword ? "text" : "password"}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            className="w-full h-[52px] px-4 rounded-xl border border-border focus:border-saffron focus:ring-1 focus:ring-saffron outline-none transition-colors text-base"
          />
        </div>

        <button 
          type="submit"
          disabled={isLoading || password !== confirmPassword || score < 2}
          className="w-full h-[52px] mt-2 bg-saffron text-white rounded-xl font-semibold text-base active:bg-saffron-dark transition-colors flex items-center justify-center disabled:opacity-50"
        >
          {isLoading ? <Loader2 size={24} className="animate-spin" /> : 'Set Password'}
        </button>
      </form>
    </div>
  );
}
