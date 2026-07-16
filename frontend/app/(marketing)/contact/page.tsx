'use client';

import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Mail, MapPin, MessageSquare, ArrowRight, Phone } from 'lucide-react';
import { motion } from 'framer-motion';

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#FFFBF3] flex flex-col font-satoshi">
      <Navbar />

      <section className="flex-1 pt-28 sm:pt-32 pb-16 sm:pb-24 md:pt-40 md:pb-32 px-5 md:px-10">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-center mb-12 sm:mb-16"
          >
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-4">
              Get in touch
            </h1>
            <p className="text-base sm:text-lg text-[#6B4220] max-w-xl mx-auto">
              Questions about pricing, a live demo, or technical help? Our team is ready.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
              className="flex flex-col gap-5"
            >
              <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#F0E3CC]">
                <div className="w-10 h-10 bg-[#FBF1DF] rounded-xl flex items-center justify-center mb-4">
                  <Mail size={20} className="text-[#92400E]" />
                </div>
                <h3 className="font-semibold text-lg text-[#1C1208] mb-1">Email</h3>
                <p className="text-sm text-[#6B4220] mb-3">We typically respond within 2 hours on business days.</p>
                <a href="mailto:hello@swadlink.com" className="text-[#92400E] font-semibold text-sm flex items-center gap-2 group hover:text-[#44260F] transition-colors">
                  hello@swadlink.com
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </a>
              </div>

              <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#F0E3CC]">
                <div className="w-10 h-10 bg-[#FBF1DF] rounded-xl flex items-center justify-center mb-4">
                  <Phone size={20} className="text-[#92400E]" />
                </div>
                <h3 className="font-semibold text-lg text-[#1C1208] mb-1">Phone</h3>
                <a href="tel:+9779800000000" className="text-[#92400E] font-semibold text-sm hover:text-[#44260F] transition-colors">+977 98XX XXX XXX</a>
              </div>

              <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#F0E3CC]">
                <div className="w-10 h-10 bg-[#FBF1DF] rounded-xl flex items-center justify-center mb-4">
                  <MapPin size={20} className="text-[#92400E]" />
                </div>
                <h3 className="font-semibold text-lg text-[#1C1208] mb-1">Office</h3>
                <p className="text-sm text-[#6B4220]">Kathmandu, Nepal</p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
              className="bg-white rounded-2xl p-6 sm:p-8 border border-[#F0E3CC]"
            >
              <div className="flex items-center gap-3 mb-6">
                <MessageSquare size={20} className="text-[#92400E]" />
                <h3 className="font-semibold text-xl text-[#1C1208]">Send a message</h3>
              </div>
              <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
                <div>
                  <label className="block text-sm font-medium text-[#44260F] mb-1.5">Name</label>
                  <input type="text" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all placeholder:text-[#6B4220]/40" placeholder="Your name" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#44260F] mb-1.5">Email</label>
                  <input type="email" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all placeholder:text-[#6B4220]/40" placeholder="you@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#44260F] mb-1.5">Message</label>
                  <textarea rows={4} className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all resize-none placeholder:text-[#6B4220]/40" placeholder="How can we help?" />
                </div>
                <button type="submit" className="w-full bg-[#92400E] text-white rounded-xl py-3.5 font-semibold hover:bg-[#78350F] transition-colors mt-2 flex items-center justify-center gap-2 group min-h-[48px]">
                  Send message
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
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
