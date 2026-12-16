import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth-screen";

export const metadata: Metadata = { title: "Create your account | DevFlow" };

export default function RegisterPage() {
  return <AuthScreen mode="register" />;
}
