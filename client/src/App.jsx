import { Routes, Route } from 'react-router';

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<p>Study Tracker</p>} />
    </Routes>
  );
}
