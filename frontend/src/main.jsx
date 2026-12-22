import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './auth.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#11212D',
            color: '#CCD0CF',
            border: '1px solid #253745',
            borderRadius: '8px',
            boxShadow: '0 6px 18px rgba(6, 20, 27, .3)',
            fontSize: '0.88rem',
            fontWeight: '600',
          },
          success: { iconTheme: { primary: '#2E8B57', secondary: '#fff' } },
          error: { iconTheme: { primary: '#C94A4A', secondary: '#fff' } },
        }}
      />
    </AuthProvider>
  </BrowserRouter>
);
