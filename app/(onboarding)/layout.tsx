import { Header } from "@/components/chrome";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <><Header bell={false} /><main>{children}</main></>;
}
