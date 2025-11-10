import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="bg-surface/80 backdrop-blur-sm sticky top-0 z-40 p-4 border-b border-border shadow-soft">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold text-text-main tracking-tight font-display">
          <span className="text-primary">Panelmu</span> Comic Storyboarder
        </h1>
        <p className="text-text-muted text-sm">AI-Powered Story-to-Comic Generator</p>
      </div>
    </header>
  );
};

export default Header;