import type { PropsWithChildren } from 'react';

/** Other platforms retain their existing launch flow. */
export default function StartupGate({ children }: PropsWithChildren) {
  return <>{children}</>;
}
