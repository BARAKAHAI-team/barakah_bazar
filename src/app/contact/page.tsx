import type { Metadata } from 'next';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Globe,
  Calendar,
  Building2,
  ArrowUpRight,
} from 'lucide-react';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';

export const metadata: Metadata = {
  title: 'Contact Us | Barakah Bazaar',
  description:
    'Get in touch with Barakah Bazaar customer support and BarakahAI operations in Bommanahalli, Bangalore for order inquiries, bridal consultations, and assistance.',
  robots: { index: true, follow: true },
};

export default function ContactPage() {
  return (
    <div className="bg-white text-[#211e18]">
      {/* Editorial Header */}
      <section className="bg-[#FAF7F2] border-b border-[#EADFC8]">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pb-14">
          <Breadcrumbs items={[{ label: 'Contact Us' }]} />

          <div className="mt-7 max-w-[760px]">
            <span className="text-[11px] font-bold tracking-[2.5px] uppercase text-[#b98725] block mb-3">
              Customer Care &amp; Inquiries
            </span>
            <h1 className="font-serif text-[32px] sm:text-[42px] font-semibold leading-[1.12] tracking-tight text-[#2c2214] m-0 mb-4">
              Contact Barakah Bazaar
            </h1>
            <p className="text-[15px] sm:text-[16px] leading-[1.75] text-[#534838] m-0">
              For order inquiries, sizing &amp; bespoke bridal assistance, bulk natural orders, or business partnerships, reach out to our team directly using the contact details below.
            </p>
          </div>
        </div>
      </section>

      {/* Main Contact Grid */}
      <section className="py-12 sm:py-14 border-b border-[#EADFC8]/70 bg-white">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Phone / Helpline */}
            <div className="p-6 sm:p-7 bg-[#FAF7F2]/70 border border-[#EADFC8] rounded-lg flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-white border border-[#EADFC8] flex items-center justify-center text-[#b98725]">
                  <Phone size={18} />
                </div>
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-[1.6px] text-[#7a6d5a] block mb-1">
                    Call &amp; Support Desk
                  </span>
                  <h2 className="font-serif text-[20px] font-semibold text-[#2c2214] m-0">
                    Phone Numbers
                  </h2>
                </div>
                <div className="space-y-2 pt-1 text-[14.5px]">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#7a6d5a] block">
                      Mobile / WhatsApp
                    </span>
                    <a
                      href="tel:+919036600668"
                      className="font-semibold text-[#2c2214] hover:text-[#8C6418] no-underline transition-colors"
                    >
                      +91 90366 00668
                    </a>
                  </div>
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#7a6d5a] block">
                      Landline
                    </span>
                    <a
                      href="tel:+918040906478"
                      className="font-semibold text-[#2c2214] hover:text-[#8C6418] no-underline transition-colors"
                    >
                      +91 80-40906478
                    </a>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EADFC8]/80 flex items-center gap-2 text-[12px] text-[#534838]">
                <Clock size={14} className="text-[#b98725] shrink-0" />
                <span>Mon &ndash; Sat, 9:30 AM &ndash; 6:30 PM IST</span>
              </div>
            </div>

            {/* Email Support */}
            <div className="p-6 sm:p-7 bg-[#FAF7F2]/70 border border-[#EADFC8] rounded-lg flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-white border border-[#EADFC8] flex items-center justify-center text-[#b98725]">
                  <Mail size={18} />
                </div>
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-[1.6px] text-[#7a6d5a] block mb-1">
                    Written Support
                  </span>
                  <h2 className="font-serif text-[20px] font-semibold text-[#2c2214] m-0">
                    Email Us
                  </h2>
                </div>
                <div className="space-y-2.5 pt-1 text-[14px]">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#7a6d5a] block">
                      General &amp; Operations
                    </span>
                    <a
                      href="mailto:info@barakahai.com"
                      className="font-semibold text-[#8C6418] hover:text-[#2c2214] underline underline-offset-4 break-all transition-colors"
                    >
                      info@barakahai.com
                    </a>
                  </div>
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-[#7a6d5a] block">
                      Order Support
                    </span>
                    <a
                      href="mailto:barakahbazaar786@gmail.com"
                      className="font-medium text-[#534838] hover:text-[#2c2214] underline underline-offset-4 break-all transition-colors"
                    >
                      barakahbazaar786@gmail.com
                    </a>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EADFC8]/80 text-[12px] text-[#534838]">
                Typical response time: within 24 business hours.
              </div>
            </div>

            {/* Registered Address */}
            <div className="p-6 sm:p-7 bg-[#FAF7F2]/70 border border-[#EADFC8] rounded-lg flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-white border border-[#EADFC8] flex items-center justify-center text-[#b98725]">
                  <MapPin size={18} />
                </div>
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-[1.6px] text-[#7a6d5a] block mb-1">
                    Registered Office
                  </span>
                  <h2 className="font-serif text-[20px] font-semibold text-[#2c2214] m-0">
                    Visit / Dispatch Hub
                  </h2>
                </div>
                <address className="not-italic text-[14.5px] leading-[1.7] text-[#2c2214] font-medium pt-1">
                  54/1, 3rd Cross, Popular Colony,<br />
                  Bommanahalli, Bangalore 560068,<br />
                  Karnataka, India
                </address>
              </div>

              <div className="pt-3 border-t border-[#EADFC8]/80">
                <a
                  href="https://maps.google.com/?q=54/1,+3rd+Cross,+Popular+Colony,+Bommanahalli,+Bangalore+560068"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#8C6418] hover:text-[#2c2214] no-underline transition-colors"
                >
                  <span>View on Google Maps</span>
                  <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Engage, Consultation & BarakahAI Operations */}
      <section className="py-12 sm:py-14 bg-[#FAF7F2]/40">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border border-[#EADFC8] rounded-lg bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[1.8px] text-[#b98725]">
                <Building2 size={13} />
                <span>Operated by BarakahAI</span>
              </span>
              <h2 className="font-serif text-[22px] sm:text-[26px] font-semibold text-[#2c2214] m-0">
                Connect &amp; Engage With Us
              </h2>
              <p className="text-[14px] leading-[1.7] text-[#534838] m-0">
                Barakah Bazaar is operated and managed by{' '}
                <a
                  href="https://www.barakahai.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#2c2214] hover:text-[#8C6418] underline decoration-[#D8CCB5] underline-offset-4"
                >
                  BarakahAI
                </a>
                . Schedule a quick 15-minute call for bespoke bridal styling, bulk orders, or business collaborations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://cal.com/barakah-ai-tuiro9/15min"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded-md text-xs font-bold uppercase tracking-wider no-underline shadow-sm transition-colors"
              >
                <Calendar size={14} />
                <span>Book Consultation</span>
              </a>
              <a
                href="https://www.barakahai.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#FAF7F2] hover:bg-[#F0E8D5] border border-[#EADFC8] text-[#2c2214] rounded-md text-xs font-semibold no-underline transition-colors"
              >
                <Globe size={14} className="text-[#b98725]" />
                <span>www.barakahai.com</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
