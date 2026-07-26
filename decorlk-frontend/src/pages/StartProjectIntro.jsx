import React from 'react';
import { useNavigate } from 'react-router-dom';

function StartProjectIntro() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FEF9F5] to-[#FFF8F0] flex-col items-center justify-center px-6 text-center">
      
      {/* Illustration */}
      <div className="mb-10">
        <img 
          src="/start-icon.png" 
          alt="Home Design" 
          className="w-48 h-48 mx-auto"
        />
      </div>

      {/* Heading */}
      <h1 className="text-3xl md:text-4xl font-medium text-gray-900 mb-4 max-w-2xl mx-auto">
        First, Let's Discover Your Home Design Style
      </h1>

      {/* Description */}
      <p className="text-gray-600 text-base md:text-lg max-w-2xl mx-auto leading-relaxed mb-10">
        To create a space you'll truly love, our designers first need to understand your taste — 
        your favorite colors, design moods, textures, and more. It all starts here, and it only takes a minute.
      </p>

      {/* Next Button */}
      <button
        onClick={() => navigate('/quiz')}
        className="bg-gradient-to-r from-[#FF7A45] to-[#FF9E5A] text-white px-12 py-3.5 rounded-lg font-semibold text-base shadow-md hover:shadow-lg hover:opacity-95 transition-all"
      >
        Next →
      </button>
    </div>
  );
}

export default StartProjectIntro;