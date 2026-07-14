'use client';

import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Mail, MapPin, MessageSquare, ArrowRight, Phone } from 'lucide-react';
import { motion } from 'framer-motion';

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#FFFBF3] flex flex-col font-jakarta">
      <Navbar />

      <section className="flex-1 pt-28 sm:pt-32 pb-16 sm:pb-24 md:pt-40 md:pb-32 px-5 md:px-10">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="text-center mb-12 sm:mb-16"
          >
            <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
              सम्पर्क गर्नुहोस्
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-6xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-3 sm:mb-4">
              तपाईंको क्याफेबारे<br className="hidden sm:block" /> कुरा गरौं।
            </h1>
            <p className="text-xs sm:text-sm text-[#6B4220]/50 max-w-xl mx-auto mb-2">
              Let&apos;s talk about your cafe.
            </p>
            <p className="text-base sm:text-lg text-[#6B4220] max-w-2xl mx-auto leading-relaxed font-devanagari">
              कस्टम मूल्य योजना, लाइभ डेमो, वा प्राविधिक प्रश्नहरूको लागि हाम्रो टोली तयार छ।
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
              className="flex flex-col gap-5"
            >
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F0E3CC] shadow-sm hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-[#FBF1DF] rounded-2xl flex items-center justify-center mb-5">
                  <Mail size={24} className="text-[#92400E]" />
                </div>
                <h3 className="font-fraunces font-bold text-xl text-[#1C1208] mb-1">इमेल सहयोग</h3>
                <p className="text-[10px] text-[#6B4220]/40 mb-2">Email support</p>
                <p className="text-sm text-[#6B4220] mb-4 font-devanagari">हाम्रो टोलीले सामान्यतया कार्य दिनमा २ घण्टाभित्र जवाफ दिन्छ।</p>
                <a href="mailto:hello@swadlink.com" className="text-[#92400E] font-semibold flex items-center gap-2 group hover:text-[#44260F] transition-colors min-h-[44px]">
                  hello@swadlink.com
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </a>
              </div>

              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F0E3CC] shadow-sm hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-[#FBF1DF] rounded-2xl flex items-center justify-center mb-5">
                  <Phone size={24} className="text-[#92400E]" />
                </div>
                <h3 className="font-fraunces font-bold text-xl text-[#1C1208] mb-1">फोन</h3>
                <p className="text-[10px] text-[#6B4220]/40 mb-2">Phone</p>
                <a href="tel:+9779800000000" className="text-[#92400E] font-semibold flex items-center gap-2 hover:text-[#44260F] transition-colors min-h-[44px]">+977 98XX XXX XXX</a>
              </div>

              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F0E3CC] shadow-sm hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-[#FBF1DF] rounded-2xl flex items-center justify-center mb-5">
                  <MapPin size={24} className="text-[#92400E]" />
                </div>
                <h3 className="font-fraunces font-bold text-xl text-[#1C1208] mb-1">कार्यालय</h3>
                <p className="text-[10px] text-[#6B4220]/40 mb-2">Office</p>
                <p className="text-[#6B4220] font-devanagari">काठमाडौं, नेपाल</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
              className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F0E3CC] shadow-lg shadow-[#92400E]/5"
            >
              <div className="flex items-center gap-3 mb-6 sm:mb-8">
                <MessageSquare size={24} className="text-[#92400E]" />
                <div>
                  <h3 className="font-fraunces font-bold text-xl sm:text-2xl text-[#1C1208]">सन्देश पठाउनुहोस्</h3>
                  <p className="text-[10px] text-[#6B4220]/40">Send a message</p>
                </div>
              </div>
              <form className="flex flex-col gap-4 sm:gap-5" onSubmit={(e) => e.preventDefault()}>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">नाम <span className="text-[#6B4220]/40 text-xs font-normal">Name</span></label>
                  <input type="text" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all" placeholder="तपाईंको नाम" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">इमेल <span className="text-[#6B4220]/40 text-xs font-normal">Email</span></label>
                  <input type="email" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all" placeholder="email@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">सन्देश <span className="text-[#6B4220]/40 text-xs font-normal">Message</span></label>
                  <textarea rows={4} className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all resize-none" placeholder="हामीले कसरी मद्दत गर्न सक्छौं?" />
                </div>
                <button type="submit" className="w-full bg-[#92400E] text-white rounded-xl py-3.5 font-bold hover:bg-[#78350F] transition-colors shadow-md mt-2 flex items-center justify-center gap-2 group min-h-[48px] active:bg-[#78350F]">
                  सन्देश पठाउनुहोस्
                  <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
