import React, { useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import V5Site from './components/V5Site';
import { startConsent } from './lib/nsxSite';

const App: React.FC = () => {
  useEffect(() => {
    startConsent();
    document.documentElement.lang = 'en-GB';
  }, []);

  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route path="*" element={<V5Site />} />
      </Routes>
    </Router>
  );
};

export default App;
