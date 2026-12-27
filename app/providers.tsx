'use client';

import { HeroUIProvider } from '@heroui/react';
import { ToastContainer } from './components/Toast';
import type { ReactNode } from 'react';

interface ProvidersProps {
  children: ReactNode;
}

export default function Providers({ children }: ProvidersProps) {
  return (
    <HeroUIProvider>
      {children}
      <ToastContainer />
    </HeroUIProvider>
  );
}
