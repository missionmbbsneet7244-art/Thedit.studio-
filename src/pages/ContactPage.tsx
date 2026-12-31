import React, { useEffect } from 'react';
import { ContactSection } from '../components/ContactSection.tsx';
import { useStudio } from '../context/StudioContext.tsx';

export const ContactPage: React.FC = () => {
  const { settings } = useStudio();

  useEffect(() => {
    document.title = `Contact — ${settings?.brandName || 'THEDIT.STUDIO'}`;
  }, [settings?.brandName]);

  return (
    <main className="min-h-screen bg-[#050505]">
      <ContactSection standalone />
    </main>
  );
};
