"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

export default function Home() {
  const { session } = useStore();
  const router = useRouter();
  useEffect(() => {
    router.replace(session ? "/inicio" : "/login");
  }, [session, router]);
  return null;
}
