'use client';

export default function Footer() {
  return (
    <footer className="bg-[#FBF1DF] border-t border-[#F0E3CC]">
      <div className="max-w-7xl mx-auto px-5 md:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Logo */}
        <div className="flex items-center">
          <img src="/logo.png" alt="Swad Link" className="h-8 w-auto object-contain grayscale opacity-80" />
        </div>

        {/* Nav links */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-satoshi text-[#6B4220]">
          <a href="/features"     className="hover:text-[#92400E] transition-colors">Features</a>
          <a href="/how-it-works" className="hover:text-[#92400E] transition-colors">How it works</a>
          <a href="/pricing"      className="hover:text-[#92400E] transition-colors">Pricing</a>
          <a href="/request-cafe" className="hover:text-[#92400E] transition-colors">Get started</a>
          <a href="mailto:hello@swadlink.com" className="hover:text-[#92400E] transition-colors">
            hello@swadlink.com
          </a>
        </div>

        <p className="text-xs font-satoshi text-[#6B4220]/70">© 2026 Swad Link. All rights reserved.</p>
      </div>
    </footer>
  );
}
