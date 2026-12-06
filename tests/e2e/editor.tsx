import React from 'react';import{createRoot}from'react-dom/client';import{SystemSheetEditor}from'../../frontend/src/features/system-creation/system-sheet-editor';
import'../../frontend/app/globals.css';import'../../frontend/src/features/system-management/system-management-page.css';
createRoot(document.getElementById('root')!).render(<main className="system-management-page"><div className="system-management-content"><div className="system-management-workspace"><SystemSheetEditor systemId="d1000000-0000-4000-8000-000000000002" systemName="Synthetic editor"/></div></div></main>);
