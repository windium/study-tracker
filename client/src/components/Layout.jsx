import { NavLink, Outlet } from 'react-router';

export default function Layout() {
  return (
    <div className="app">
      <header className="app-header">
        <h1 className="brand">Study Tracker</h1>
        <nav>
          <NavLink to="/" end>
            Tasks
          </NavLink>
          <NavLink to="/courses">Courses</NavLink>
        </nav>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
