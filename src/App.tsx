import { Route, Routes } from "react-router-dom";
import { Admin } from "./Admin";
import { Sannasa } from "./Sannasa";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Sannasa />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
  );
}
