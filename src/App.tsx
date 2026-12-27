import { Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Admin } from "./Admin";
import { lazyPage, Resilient } from "./Resilient";

const Sannasa = lazyPage(() => import("./Sannasa").then((m) => ({ default: m.Sannasa })));
const Potha = lazyPage(() => import("./potha/Potha").then((m) => ({ default: m.Potha })));
const Islands = lazyPage(() => import("./islands/Islands").then((m) => ({ default: m.Islands })));
const Book = lazyPage(() => import("./book/Book").then((m) => ({ default: m.Book })));
const Railway = lazyPage(() => import("./railway/Railway").then((m) => ({ default: m.Railway })));
const Treasure = lazyPage(() => import("./treasure/Treasure").then((m) => ({ default: m.Treasure })));

export default function App() {
  return (
    <Resilient>
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Sannasa />} />
        <Route path="/admin" element={<Admin />} />
        {/* the palm-leaf manuscript edition */}
        <Route path="/1" element={<Potha />} />
        <Route path="/1/admin" element={<Admin base="/1" />} />
        {/* the royal treasure chest edition */}
        <Route path="/2" element={<Treasure />} />
        <Route path="/2/admin" element={<Admin base="/2" />} />
        {/* the floating islands edition */}
        <Route path="/3" element={<Islands />} />
        <Route path="/3/admin" element={<Admin base="/3" />} />
        {/* the railway to forever edition */}
        <Route path="/4" element={<Railway />} />
        <Route path="/4/admin" element={<Admin base="/4" />} />
        {/* the book of divine love, a living storybook */}
        <Route path="/5" element={<Book />} />
        <Route path="/5/admin" element={<Admin base="/5" />} />
      </Routes>
    </Suspense>
    </Resilient>
  );
}
