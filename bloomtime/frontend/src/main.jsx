import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { GardenProvider } from './context/GardenContext';
import './index.css';
import './styles/theme.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <GardenProvider>
          <App />
        </GardenProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
