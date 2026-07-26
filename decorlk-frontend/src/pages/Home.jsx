import React, { useState, useEffect } from 'react';
import { FiArrowRight, FiStar, FiUsers, FiZap } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import axios from 'axios';

function Home() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const bgImages = [
    'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?q=80&w=2832',
    'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=2832',
    'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=2832',
    'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?q=80&w=2832',
  ];

  const [currentBg, setCurrentBg] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBg((prev) => (prev + 1) % bgImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    axios.get('http://localhost:5000/api/projects?limit=4')
  .then(res => {
        console.log('Projects API Response:', res.data);
        setProjects(res.data);
        setLoading(false);
      })
  .catch(err => {
        console.log('Backend Error:', err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="bg-white">
      {/* Hero Section */}
      <div className="relative h-[650px] w-full overflow-hidden">
        {bgImages.map((img, index) => (
          <img
            key={index}
            src={img}
            alt="Background"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
              index === currentBg? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        <div className="absolute inset-0 bg-black/5"></div>

        <div className="absolute inset-0 flex items-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
            <div className="bg-white/10 backdrop-blur-3xl rounded-3xl p-8 md:p-12 max-w-xl shadow-2xl border-white/80 ring-1 ring-white/30">
              <h1 className="text-4xl md:text-6xl font-bold text-gray-900 leading-tight">
                Design Your Dream Space Online
              </h1>
              <p className="text-gray-700 mt-5 text-lg">
                Work 1:1 with expert interior designers to create a personalized design,
                complete with curated furniture — tailored to your space and style.
              </p>

              <div className="flex gap-4 mt-8">
                
                <Link to="/projects" className="border-2 border-gray-300 text-gray-700 px-7 py-3.5 rounded-xl font-semibold hover:bg-white/50 flex items-center">
                  Explore Designs
                </Link>
              </div>

              <div className="flex gap-10 mt-10">
                <div className="flex items-center gap-3">
                  <FiStar className="text-[#FFD23F]" size={28} />
                  <div>
                    <p className="font-bold text-xl text-gray-900">4.7</p>
                    <p className="text-sm text-gray-600">Customer Rating</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <FiUsers className="text-[#FFD23F]" size={28} />
                  <div>
                    <p className="font-bold text-xl text-gray-900">200,000+</p>
                    <p className="text-sm text-gray-600">Designs Delivered</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2">
          {bgImages.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentBg(index)}
              className={`h-2 rounded-full transition-all ${
                index === currentBg? 'bg-white w-8' : 'bg-white/50 w-2'
              }`}
            />
          ))}
        </div>
      </div>

     

      {/* Recent Projects Section */}
      <section className="py-20 px-4 bg-gray-200">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-3 text-gray-900">OUR RECENT PROJECTS</h2>
          <p className="text-center text-gray-600 mb-14 text-lg">Get inspired by our latest interior transformations</p>

          {loading? (
            <p className="text-center text-gray-500">Loading projects...</p>
          ) : projects.length === 0? (
            <p className="text-center text-gray-500">No projects found</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {projects.slice(0, 4).map(item => (
                  <Link to={`/projects/${item.id}`} key={item.id} className="rounded-2xl overflow-hidden relative group shadow-xl cursor-pointer block">
                    {item.main_image? (
                      <img
                        src={`http://localhost:5000${item.main_image}`}
                        alt={item.title}
                        className="w-full h-72 object-cover group-hover:scale-110 transition-transform duration-500"
                        onError={(e) => {
                          e.target.src = 'https://placehold.co/600x400/0A0F1F/FFF?text=DecorLK'
                        }}
                      />
                    ) : (
                      <div className="w-full h-72 bg-gray-700 flex items-center justify-center text-white">
                        No Image
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex-col justify-end p-5">
                      <p className="text-white font-bold text-xl">{item.title}</p>
                      <p className="text-white/90 text-sm mt-1">{item.style} - {item.category_name}</p>
                    </div>
                  </Link>
                ))}
              </div>

              {projects.length >= 4 && (
                <div className="text-center mt-12">
                  <Link
                    to="/projects"
                    className="bg-gradient-to-r from-[#FF8C42] to-[#FFD23F] text-white px-8 py-4 rounded-lg font-bold inline-flex items-center gap-2 hover:opacity-90 transition shadow-lg"
                  >
                    Explore More Projects
                    <FiArrowRight />
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default Home;
