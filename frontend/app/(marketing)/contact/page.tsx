'use client';

import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Mail, MapPin, MessageSquare, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#FFFBF3] flex flex-col font-jakarta">
      <Navbar />
      
      {/* Content */}
      <section className="flex-1 pt-32 pb-24 md:pt-40 md:pb-32 px-5 md:px-10">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="text-center mb-16"
          >
            <span className="inline-flex items-center gap-2 bg-[#92400E]/8 border border-[#92400E]/15 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#92400E] mb-5">
              Contact Us
            </span>
            <h1 className="text-4xl md:text-6xl font-fraunces font-bold text-[#1C1208] tracking-tight mb-6">
              Let&apos;s talk about<br />your cafe.
            </h1>
            <p className="text-lg text-[#6B4220] max-w-2xl mx-auto leading-relaxed">
              Whether you need a custom pricing plan, want to see a live demo, or have technical questions, our team is ready to help.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
            {/* Contact Info */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
              className="flex flex-col gap-6"
            >
              <div className="bg-white rounded-3xl p-8 border border-[#F0E3CC] shadow-sm hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-[#FBF1DF] rounded-2xl flex items-center justify-center mb-6">
                  <Mail size={24} className="text-[#92400E]" />
                </div>
                <h3 className="font-fraunces font-bold text-xl text-[#1C1208] mb-2">Email support</h3>
                <p className="text-[#6B4220] mb-4">Our team typically responds within 2 hours during business days.</p>
                <a href="mailto:hello@swadlink.com" className="text-[#92400E] font-semibold flex items-center gap-2 group hover:text-[#44260F] transition-colors">
                  hello@swadlink.com
                  <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                </a>
              </div>

              <div className="bg-white rounded-3xl p-8 border border-[#F0E3CC] shadow-sm hover:shadow-md transition-shadow">
                <div className="w-12 h-12 bg-[#FBF1DF] rounded-2xl flex items-center justify-center mb-6">
                  <MapPin size={24} className="text-[#92400E]" />
                </div>
                <h3 className="font-fraunces font-bold text-xl text-[#1C1208] mb-2">Office</h3>
                <p className="text-[#6B4220]">Kathmandu, Nepal</p>
              </div>
            </motion.div>

            {/* Quick Contact Form */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
              className="bg-white rounded-3xl p-8 border border-[#F0E3CC] shadow-lg shadow-[#92400E]/5"
            >
              <div className="flex items-center gap-3 mb-8">
                <MessageSquare size={24} className="text-[#92400E]" />
                <h3 className="font-fraunces font-bold text-2xl text-[#1C1208]">Send a message</h3>
              </div>
              <form className="flex flex-col gap-5" onSubmit={(e) => e.preventDefault()}>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">Name</label>
                  <input type="text" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all" placeholder="John Doe" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">Email</label>
                  <input type="email" className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all" placeholder="john@example.com" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#44260F] mb-2">Message</label>
                  <textarea rows={4} className="w-full bg-[#FFFBF3] border border-[#F0E3CC] rounded-xl px-4 py-3 text-[#1C1208] focus:outline-none focus:border-[#92400E] focus:ring-1 focus:ring-[#92400E] transition-all resize-none" placeholder="How can we help?" />
                </div>
                <button type="submit" className="w-full bg-[#92400E] text-white rounded-xl py-3.5 font-bold hover:bg-[#78350F] transition-colors shadow-md mt-2 flex items-center justify-center gap-2 group">
                  Send Message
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
