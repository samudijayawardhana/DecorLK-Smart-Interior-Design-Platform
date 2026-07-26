import { motion } from 'framer-motion';
import { Play, ArrowRight, Users, Briefcase, FileText, Star, Lightbulb, ShieldCheck, Headphones, Leaf, Sparkles } from 'lucide-react';

function AboutUs() {
  const fadeInUp = {
    initial: { opacity: 0, y: 60 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.6 }
  };

  const stagger = {
    whileInView: { transition: { staggerChildren: 0.1 } },
    viewport: { once: true }
  };

  return (
    <div className="bg-[#FCFCFD] text-gray-800 overflow-hidden">
      {/* Hero Section */}
      <section className="relative container mx-auto px-6 pt-20 lg:pt-32 pb-16 lg:pb-24">
        {/* Background Gradient */}
        <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-gradient-to-l from-orange-50 to-transparent blur-3xl -z-10" />
        
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <motion.div {...fadeInUp}>
            <div className="inline-flex items-center gap-2 bg-orange-50 text-orange-600 px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              ABOUT US
            </div>
            <h1 className="text-5xl lg:text-7xl font-bold text-gray-900 mb-4 leading-tight">
              About <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-orange-600">DecorLK</span>
            </h1>
            <h2 className="text-xl lg:text-2xl text-gray-600 font-light mb-8">
              Designing Spaces. <span className="font-medium text-gray-900">Enhancing Lives.</span>
            </h2>
            <p className="text-gray-600 leading-relaxed mb-10 text-lg max-w-xl">
              DecorLK is a smart interior design platform that connects clients with professional designers, 
              leverages AI technology, and delivers beautiful, functional spaces tailored to your style and budget.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="group bg-gray-900 hover:bg-orange-500 text-white px-8 py-4 rounded-xl font-medium flex items-center gap-2 transition-all duration-300"
              >
                Our Story 
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </motion.button>
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="flex items-center gap-3 text-gray-700 hover:text-orange-500 font-medium transition group"
              >
                <div className="w-14 h-14 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm group-hover:shadow-lg group-hover:border-orange-200 transition-all">
                  <Play className="w-5 h-5 ml-1 text-gray-900 group-hover:text-orange-500" fill="currentColor" />
                </div>
                Watch Our Video
              </motion.button>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative"
          >
            <div className="absolute -inset-4 bg-gradient-to-tr from-orange-500/20 to-orange-300/20 rounded-3xl blur-2xl -z-10" />
            <img 
              src="/login.jpg" 
              alt="Modern living room" 
              className="w-full h-full object-cover rounded-3xl shadow-2xl"
            />
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5, duration: 0.6 }}
              className="absolute -bottom-6 -left-6 bg-white/80 backdrop-blur-lg p-6 rounded-2xl shadow-xl border border-white/20"
            >
              <div className="flex items-center gap-4">
                <div className="text-3xl font-bold text-gray-900">4.9</div>
                <div>
                  <div className="flex text-orange-400">
                    {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4" fill="currentColor" />)}
                  </div>
                  <p className="text-sm text-gray-600">Average Rating</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Who We Are Section */}
      <section className="py-20 lg:py-32 bg-white">
        <div className="container mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div 
              {...fadeInUp}
              className="relative order-2 lg:order-1"
            >
              <div className="absolute -inset-4 bg-gradient-to-br from-gray-900/10 to-transparent rounded-3xl blur-2xl -z-10" />
              <img 
                src="/login.jpg" 
                alt="Interior design showcase" 
                className="w-full rounded-3xl shadow-xl"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <motion.button 
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="w-20 h-20 bg-white/90 backdrop-blur-md rounded-full flex items-center justify-center shadow-2xl border border-white/30"
                >
                  <Play className="w-7 h-7 text-orange-500 ml-1" fill="currentColor" />
                </motion.button>
              </div>
            </motion.div>

            <motion.div {...fadeInUp} className="order-1 lg:order-2">
              <p className="text-orange-500 font-semibold tracking-widest uppercase mb-3 text-sm">Who We Are</p>
              <h2 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-6 leading-tight">
                We Are More Than Just Interior Designers
              </h2>
              <p className="text-gray-600 mb-10 text-lg">
                At DecorLK, we believe that every space has the potential to inspire. 
                Our platform combines creativity, technology, and expertise to help you design your dream space with ease.
              </p>
              <motion.div variants={stagger} className="space-y-6">
                <FeatureItem 
                  icon={<Users className="w-5 h-5" />} 
                  title="Professional Designers"
                  desc="Work with verified and experienced interior designers."
                />
                <FeatureItem 
                  icon={<Lightbulb className="w-5 h-5" />} 
                  title="AI-Powered Solutions"
                  desc="Get smart design recommendations and visualizations."
                />
                <FeatureItem 
                  icon={<Headphones className="w-5 h-5" />} 
                  title="End-to-End Support"
                  desc="From concept to completion, we are with you every step."
                />
                <FeatureItem 
                  icon={<ShieldCheck className="w-5 h-5" />} 
                  title="Affordable & Transparent"
                  desc="Clear pricing, no hidden costs, and budget-friendly solutions."
                />
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

     

      {/* Mission & Vision Section */}
      <section className="container mx-auto px-6 py-20 lg:py-32">
        <motion.div variants={stagger} className="grid lg:grid-cols-2 gap-8">
          <motion.div variants={fadeInUp} className="group relative bg-gradient-to-br from-gray-50 to-white rounded-3xl p-10 lg:p-12 border border-gray-100 hover:border-orange-200 transition-all duration-300 hover:shadow-xl">
            <div className="absolute top-8 right-8 w-16 h-16 bg-orange-500/5 rounded-2xl rotate-12 group-hover:rotate-0 transition-transform duration-500" />
            <p className="text-orange-500 font-semibold tracking-widest uppercase mb-3 text-sm">Our Mission</p>
            <h3 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-6">Our Mission</h3>
            <div className="w-12 h-1 bg-gradient-to-r from-orange-500 to-orange-300 mb-6 rounded-full"></div>
            <p className="text-gray-600 leading-relaxed text-lg">
              To make professional interior design accessible to everyone through innovative technology, 
              creative solutions, and exceptional service.
            </p>
          </motion.div>

          <motion.div variants={fadeInUp} className="group relative bg-gradient-to-br from-gray-900 to-gray-800 rounded-3xl p-10 lg:p-12 text-white hover:shadow-2xl transition-all duration-300">
            <div className="absolute top-8 right-8 w-16 h-16 bg-white/5 rounded-2xl rotate-12 group-hover:rotate-0 transition-transform duration-500" />
            <p className="text-orange-400 font-semibold tracking-widest uppercase mb-3 text-sm">Our Vision</p>
            <h3 className="text-3xl lg:text-4xl font-bold mb-6">Our Vision</h3>
            <div className="w-12 h-1 bg-gradient-to-r from-orange-500 to-orange-300 mb-6 rounded-full"></div>
            <p className="text-gray-300 leading-relaxed text-lg">
              To become the leading interior design platform that empowers people to create beautiful, 
              sustainable, and functional spaces worldwide.
            </p>
          </motion.div>
        </motion.div>
      </section>

      {/* Values Section */}
      <section className="bg-white py-20 lg:py-32">
        <div className="container mx-auto px-6">
          <motion.div {...fadeInUp} className="text-center mb-16">
            <p className="text-orange-500 font-semibold tracking-widest uppercase mb-3 text-sm">Our Values</p>
            <h2 className="text-4xl lg:text-5xl font-bold text-gray-900">
              The Principles That Guide Us
            </h2>
          </motion.div>
          <motion.div variants={stagger} className="grid md:grid-cols-3 lg:grid-cols-5 gap-6">
            <ValueCard 
              icon={<Lightbulb />} 
              title="Creativity" 
              desc="We bring innovative ideas to life in every space." 
            />
            <ValueCard 
              icon={<Star />} 
              title="Quality" 
              desc="We are committed to delivering the highest quality in everything we do." 
            />
            <ValueCard 
              icon={<ShieldCheck />} 
              title="Integrity" 
              desc="We believe in honesty, transparency, and building trust with our clients." 
            />
            <ValueCard 
              icon={<Users />} 
              title="Customer Focus" 
              desc="Our clients' satisfaction is at the heart of our business." 
            />
            <ValueCard 
              icon={<Leaf />} 
              title="Sustainability" 
              desc="We design spaces that are environmentally responsible and eco-friendly." 
            />
          </motion.div>
        </div>
      </section>
    </div>
  )
}

// Helper Components with Animation
function FeatureItem({ icon, title, desc }) {
  return (
    <motion.div 
      variants={fadeInUp}
      className="flex gap-5 group"
    >
      <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center flex-shrink-0 group-hover:bg-orange-500 group-hover:text-white transition-all duration-300">
        {icon}
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-1 text-lg">{title}</h4>
        <p className="text-gray-600">{desc}</p>
      </div>
    </motion.div>
  )
}

function StatItem({ icon, value, label }) {
  return (
    <motion.div variants={fadeInUp} className="flex flex-col items-center group">
      <div className="w-14 h-14 bg-gradient-to-br from-orange-50 to-orange-100 text-orange-500 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
        {icon}
      </div>
      <p className="text-4xl font-bold text-gray-900">{value}</p>
      <p className="text-gray-600 mt-1">{label}</p>
    </motion.div>
  )
}

function ValueCard({ icon, title, desc }) {
  return (
    <motion.div 
      variants={fadeInUp}
      whileHover={{ y: -8 }}
      className="group bg-gray-50/50 rounded-3xl p-8 text-center border border-gray-100 hover:border-orange-200 hover:bg-white hover:shadow-xl transition-all duration-300"
    >
      <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-300">
        {icon}
      </div>
      <h4 className="font-bold text-gray-900 mb-3 text-lg">{title}</h4>
      <p className="text-gray-600 leading-relaxed">{desc}</p>
    </motion.div>
  )
}

const fadeInUp = {
  initial: { opacity: 0, y: 60 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.6 }
};

export default AboutUs
