"use client";

/* The whole home page, in order. Use it in app/page.tsx (see README).
   NavBar and Footer come from your layout; if not, they are added here. */

import About from "./About";
import Facts from "./Facts";
import Gallery from "./Gallery";
import Hero from "./Hero";
import Process from "./Process";
import Products from "./Products";
import Quote from "./Quote";
import Why from "./Why";

export default function HomePage() {
  return (
    <main className="overflow-x-clip bg-[#fbfaf6] text-[#1a1f17]">
      <Hero />
      <Facts />
      <About />
      <Process />
      <Products />
      <Why />
      <Gallery />
      <Quote />
    </main>
  );
}
