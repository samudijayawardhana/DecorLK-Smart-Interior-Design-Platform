import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

function Projects() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [selectedCategory]);

  const fetchCategories = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/categories');
      setCategories(res.data);
    } catch (err) {
      console.log('Error fetching categories:', err);
    }
  };

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const url = selectedCategory === 'All'
      ? 'http://localhost:5000/api/projects'
        : `http://localhost:5000/api/projects?category=${encodeURIComponent(selectedCategory)}`;
      const res = await axios.get(url);
      setProjects(res.data);
    } catch (err) {
      console.log('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const scroll = (direction) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === 'left'? -300 : 300,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className="min-h-screen bg-white pt-24 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="bg-gray-50 rounded-2xl p-6 md:p-8 mb-12">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">
            Interior Design Ideas for Every Space in Your Home
          </h2>
          <p className="text-gray-600">
            Whether you're starting from scratch or refreshing a room, finding the right interior design ideas can help you create a space that reflects your personality and meets your lifestyle needs.
          </p>
        </div>

        <div className="relative mb-12">
          <div className="flex items-center gap-3">
            <button
              onClick={() => scroll('left')}
              className="hidden md:flex w-10 h-10 bg-white rounded-full shadow-md items-center justify-center hover:bg-gray-100 z-10 border"
            >
              <FiChevronLeft size={20} />
            </button>

            <div
              ref={scrollRef}
              className="flex gap-4 overflow-x-auto scrollbar-hide scroll-smooth pb-2"
              style={{ scrollbarWidth: 'none' }}
            >
              <div
                onClick={() => setSelectedCategory('All')}
                className={`relative flex-shrink-0 w-40 h-52 md:w-48 md:h-60 rounded-2xl overflow-hidden cursor-pointer transition transform hover:scale-105 ${
                  selectedCategory === 'All'? 'ring-4 ring-orange-500' : ''
                }`}
              >
                <div className="w-full h-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
                  <p className="text-white font-bold text-lg">All</p>
                </div>
              </div>

              {categories.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`relative flex-shrink-0 w-40 h-52 md:w-48 md:h-60 rounded-2xl overflow-hidden cursor-pointer transition transform hover:scale-105 ${
                    selectedCategory === cat.name? 'ring-4 ring-orange-500' : ''
                  }`}
                >
                  <img
                    src={cat.image 
                      ? `http://localhost:5000${cat.image}`
                      : `https://placehold.co/400x500/FF7F50/ffffff?text=${encodeURIComponent(cat.name)}`
                    }
                    alt={cat.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.src = `https://placehold.co/400x500/FF7F50/ffffff?text=${encodeURIComponent(cat.name)}`
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="text-white font-bold text-sm md:text-base flex items-center gap-1">
                      {cat.name} <span>→</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => scroll('right')}
              className="hidden md:flex w-10 h-10 bg-white rounded-full shadow-md items-center justify-center hover:bg-gray-100 z-10 border"
            >
              <FiChevronRight size={20} />
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl md:text-3xl font-bold text-gray-900">
              {selectedCategory === 'All'? 'Explore All Design Ideas' : `${selectedCategory} Ideas`}
            </h2>
            {selectedCategory!== 'All' && (
              <button
                onClick={() => setSelectedCategory('All')}
                className="text-orange-500 font-semibold hover:text-orange-400"
              >
                Clear Filter
              </button>
            )}
          </div>

          {loading? (
            <div className="text-center py-16"><p className="text-gray-500">Loading designs...</p></div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="bg-white rounded-2xl overflow-hidden hover:shadow-xl transition group"
                >
                  <div className="relative h-64 overflow-hidden rounded-2xl">
                    <img
                      src={project.main_image? `http://localhost:5000${project.main_image}` : 'https://placehold.co/600x400'}
                      alt={project.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                      onError={(e) => {
                        e.target.src = 'https://placehold.co/600x400'
                      }}
                    />
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-gray-500 mb-1">{project.category_name}</p>
                    <h3 className="font-bold text-gray-900 text-base leading-snug group-hover:text-orange-500 transition">
                      {project.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {!loading && projects.length === 0 && (
            <div className="text-center py-16">
              <p className="text-gray-500 text-lg">No designs found for {selectedCategory}</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Projects;