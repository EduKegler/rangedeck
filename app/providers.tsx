'use client';

import type { ReactNode } from 'react';
import { Message } from './components/ui/Message';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Message />
    </>
  );
}
