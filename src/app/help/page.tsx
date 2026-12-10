import { permanentRedirect } from "next/navigation";

export default function HelpRedirectPage() {
  permanentRedirect("/support");
}
