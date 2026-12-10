import { BackHome } from "@/components/BackHome";
import { CartDrawer, CartPill } from "@/components/Cart";
import { BottomNav, TopNav } from "@/components/Nav";
import { WhatsAppAssistant } from "@/components/WhatsAppAssistant";

/** Customer site chrome: navigation, bag pill and drawer. The admin console has its own shell. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopNav />
      <main id="content" className="pb-36 md:pb-24">
        <BackHome className="mx-auto max-w-6xl px-5 pt-4" />
        {children}
      </main>
      <BottomNav />
      <CartPill />
      <CartDrawer />
      <WhatsAppAssistant />
    </>
  );
}
