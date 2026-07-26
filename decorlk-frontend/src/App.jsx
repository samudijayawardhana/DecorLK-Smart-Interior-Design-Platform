import { Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Projects from './pages/Projects';
import Admin from './pages/Admin';
import HowItWorks from './pages/HowItWorks';
import AboutUs from './pages/AboutUs';
import Review from './pages/Review';
import ContactUs from './pages/ContactUs';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminLayout from './components/AdminLayout';
import StartProjectIntro from './pages/StartProjectIntro';
import StyleQuiz from './pages/StyleQuiz'; 
import DesignOptions from './pages/DesignOptions';
import ProjectDetails from './pages/ProjectDetails';

import UserDashboard from './pages/UserDashboard';
import DesignerDashboard from './pages/DesignerDashboard';

function App() {
  const location = useLocation();

  const hideFooterRoutes = ['/login', '/register', '/admin', '/designer-dashboard'];
  const hideNavbarRoutes = ['/login', '/register', '/admin', '/designer-dashboard']; 

  const shouldHideFooter = hideFooterRoutes.some(route => 
    location.pathname.toLowerCase().startsWith(route.toLowerCase())
  );
  const shouldHideNavbar = hideNavbarRoutes.some(route => 
    location.pathname.toLowerCase().startsWith(route.toLowerCase())
  );

  return (
    <>
      {!shouldHideNavbar && <Navbar />}
      
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/review" element={<Review />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/StartProjectIntro" element={<StartProjectIntro />} />
        <Route path="/quiz" element={<StyleQuiz />} /> 
        <Route path="/design-options" element={<DesignOptions />} />
        <Route path="/projects/:id" element={<ProjectDetails />} />
        
        <Route path="/my-projects" element={<UserDashboard />} />
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/designer-dashboard" element={<DesignerDashboard />} />
        <Route path="/DesignerDashboard" element={<DesignerDashboard />} />
        

        
          
          
         <Route path="/admin" element={<AdminLayout />}>
         <Route path=""  element={<Admin/>}/>
        </Route>
      </Routes>

      {!shouldHideFooter && <Footer />}
    </>
  );
}

export default App;