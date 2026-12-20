import { AboutSection, JourneySection, ProcessSection } from "@/components/landing/AboutProcess";
import { Calculator } from "@/components/landing/Calculator";
import { CoverageSection } from "@/components/landing/Coverage";
import { CtaBanner } from "@/components/landing/CtaBanner";
import { FaqSection } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { ServiceShowcase } from "@/components/landing/ServiceShowcase";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { TestimonialsSection } from "@/components/landing/Testimonials";
import { TrackingSection } from "@/components/landing/TrackingWidget";
import { getServices } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const services = await getServices({ activeOnly: true });

  return (
    <div className="min-h-dvh bg-surface text-on-surface">
      <SmoothScroll />
      <a
        href="#layanan"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-on-surface focus:px-4 focus:py-2 focus:text-[14px] focus:font-semibold focus:text-surface"
      >
        Lewati ke layanan
      </a>
      <div className="bg-surface-warm">
        <LandingNavbar />
        <Hero />
      </div>
      <main>
        <ServiceShowcase services={services} />
        <Calculator services={services} />
        <ProcessSection />
        <AboutSection />
        <JourneySection />
        <CoverageSection />
        <TrackingSection />
        <TestimonialsSection />
        <FaqSection />
        <CtaBanner />
      </main>
      <LandingFooter />
    </div>
  );
}
