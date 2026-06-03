import { LayoutDashboard, GitBranch, SlidersHorizontal, Box, Download } from 'lucide-react'

function Navigation({ activeView, onViewChange }) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={18} /> },
    { id: 'sld', label: 'Single-Line Diagram', icon: <GitBranch size={18} /> },
    { id: 'control', label: 'Control Panel', icon: <SlidersHorizontal size={18} /> },
    { id: '3d', label: '3D Digital Twin', icon: <Box size={18} /> },
    { id: 'data', label: 'Data & Export', icon: <Download size={18} /> }
  ]

  return (
    <nav className="navigation">
      <div className="nav-container">
        {navItems.map(item => (
          <button
            key={item.id}
            className={`nav-item ${activeView === item.id ? 'active' : ''}`}
            onClick={() => onViewChange(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export default Navigation
