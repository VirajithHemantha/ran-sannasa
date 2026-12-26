import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Admin } from "./Admin";

const Sannasa = lazy(() => import("./Sannasa").then((m) => ({ default: m.Sannasa })));
const Potha = lazy(() => import("./potha/Potha").then((m) => ({ default: m.Potha })));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Sannasa />} />
        <Route path="/admin" element={<Admin />} />
        {/* the palm-leaf manuscript edition */}
        <Route path="/1" element={<Potha />} />
        <Route path="/1/admin" element={<Admin base="/1" />} />
      </Routes>
    </Suspense>
  );
}
