import { redirect } from "next/navigation";

// The consumer app is the product's entry point.
export default function Home() {
  redirect("/b2c");
}
