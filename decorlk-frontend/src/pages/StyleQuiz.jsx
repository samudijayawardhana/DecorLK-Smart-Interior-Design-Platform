import { useState, useEffect ,useRef} from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import axios from 'axios'
import {useNavigate}from 'react-router-dom'
import { MessageCircle, Calendar, X, Send } from 'lucide-react'

const API_URL = 'http://localhost:5000/api'

// FIX: These range strings are just display copy for each budget_level.
// The actual multiplier now comes from the server (/api/budget/multipliers),
// which reads from the admin-configurable budget_multipliers table.
const BUDGET_RANGE_TEXT = {
  luxury: 'Rs. 3.5M+',
  premium: 'Rs. 2.5M - 3.0M',
  standard: 'Rs. 1.2M - 2.0M',
  basic: 'Rs. 0.5M - 1.2M'
};

const StyleQuiz = () => {
  const navigate=useNavigate();
  const [step, setStep] = useState(1)
  const [answers, setAnswers] = useState({
    name: '',
    style: '', // preferred design style
    roomDetails: [], // {id, count, sqft}
    colors: [],
    timeline: '',
    budget: null
  })
  const [direction, setDirection] = useState(1)
  const [showGreeting, setShowGreeting] = useState(false)
  const [budget, setBudget] = useState(null)
  const [breakdown, setBreakdown] = useState({})
  const [materials, setMaterials] = useState([])
  const [selectedMaterials, setSelectedMaterials] = useState([])
  const [materialFilterCat, setMaterialFilterCat] = useState('all');
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ email: '', phone: '' })
  const [user, setUser] = useState(null)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [estimationId, setEstimationId] = useState(null)
  // FIX: budget levels (luxury/premium/standard/basic + label) now come from
  // the DB via /api/budget/multipliers, instead of being hardcoded here.
  // This is the same source of truth the admin Settings > Pricing tab edits,
  // and the same source the server itself uses in /api/budget/calculate.
  const [budgetLevels, setBudgetLevels] = useState([])
  const totalSteps = 8

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      setForm({
        email: parsedUser.email || '',
        phone: parsedUser.phone || ''
      });
    }
    axios.get(`${API_URL}/budget/materials`).then(res => setMaterials(res.data)).catch(() => {});
    axios.get(`${API_URL}/budget/multipliers`).then(res => setBudgetLevels(res.data)).catch(() => {});
  }, []);

  const nextStep = () => {
    if (step === 1 && answers.name) {
      setShowGreeting(true)
      setTimeout(() => {
        setShowGreeting(false)
        setDirection(1)
        setStep(2) // Jump to Step 2 (Style)
      }, 2500)
      return
    }
    setDirection(1)
    setStep(step + 1)
  }

  const prevStep = () => {
    setDirection(-1)
    setStep(step - 1)
  }
  const handleGetPlan = () => {
  navigate('/design-options', {
    state: {
      quizData: answers,
      budget: budget,
      estimationId: estimationId,
      selectedMaterials: selectedMaterials,
      breakdown: breakdown,
      totalRooms: getTotalRooms(),
      totalSqft: getTotalSqft(),
      form: form,
      userId: user?.id || null
    }
  });
}

  const handleAnswer = (key, value) => {
    setAnswers({...answers, [key]: value })
  }

  const handleMultiSelect = (key, value) => {
    const current = answers[key] || []
    if (current.includes(value)) {
      handleAnswer(key, current.filter(v => v!== value))
    } else {
      handleAnswer(key, [...current, value])
    }
  }

  const handleRoomToggle = (roomId) => {
    const current = answers.roomDetails || []
    const exists = current.find(r => r.id === roomId)
    if (exists) {
      setAnswers({
       ...answers,
        roomDetails: current.filter(r => r.id!== roomId)
      })
    } else {
      setAnswers({
       ...answers,
        roomDetails: [...current, { id: roomId, count: 1, sqft: 100 }]
      })
    }
  }

  const updateRoomCount = (roomId, newCount) => {
    const current = answers.roomDetails || []
    if (newCount <= 0) {
      setAnswers({
       ...answers,
        roomDetails: current.filter(r => r.id!== roomId)
      })
    } else {
      setAnswers({
       ...answers,
        roomDetails: current.map(r => r.id === roomId? {...r, count: newCount } : r)
      })
    }
  }

  const updateRoomSqft = (roomId, sqft) => {
    const current = answers.roomDetails || []
    setAnswers({
     ...answers,
      roomDetails: current.map(r => r.id === roomId? {...r, sqft: parseInt(sqft) || 0 } : r)
    })
  }

  const getTotalRooms = () => {
    const rooms = answers.roomDetails || []
    return rooms.reduce((sum, r) => sum + r.count, 0)
  }

  const getTotalSqft = () => {
    const rooms = answers.roomDetails || []
    return rooms.reduce((sum, r) => sum + (r.sqft * r.count), 0)
  }

  const laborDays = Math.max(5, Math.round(getTotalSqft() / 150));

  const handleMaterialChange = (id, qty) => {
    setSelectedMaterials(prev => {
      const exists = prev.find(m => m.id === id);
      if (exists) {
        return prev.map(m => m.id === id? {...m, qty: parseInt(qty) || 0 } : m);
      }
      return [...prev, { id, qty: parseInt(qty) || 0 }];
    });
  };

  const handleCalculateBudget = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const roomDetails = answers.roomDetails.map(r => ({
        type: r.id,
        sqft: r.sqft,
        count: r.count
      }))

      // FIX: We no longer compute or send a numeric style_multiplier from
      // the client. The server resolves the real multiplier itself from the
      // budget_multipliers table using budget_level - this is what keeps
      // the quiz in sync with whatever an admin configures in Settings, and
      // stops the client from being able to fake a lower/higher multiplier.
      const payload = {
        room_details: roomDetails,
        total_sqft: getTotalSqft(),
        budget_level: answers.budget,
        materials: selectedMaterials.filter(m => m.qty > 0),
        labor_days: laborDays
      }

      const res = await axios.post(`${API_URL}/budget/calculate`, payload, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      })

      setBudget(res.data.total_estimate)
      setBreakdown(res.data.breakdown)
      setEstimationId(res.data.id)
      setStep(8)
    } catch (err) {
      setErrorMsg('Calculation failed. Please try again.')
      console.error(err)
    }
    setLoading(false)
  }

  const submitQuiz = async () => {
    if (!form.email) {
      setErrorMsg('Please enter your email')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_URL}/quiz/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.id || null,
          name: answers.name || user?.name,
          email: form.email,
          phone: form.phone,
          budgetRange: answers.budget,
          totalRooms: getTotalRooms(),
          finishType: answers.budget,
          answers: answers,
          estimatedBudget: budget,
          estimationId: estimationId,
          selectedMaterials: selectedMaterials,
          breakdown: breakdown
        })
      })

      const data = await res.json()

      if (data.success) {
        setSuccessMsg('Submitted successfully! Check your email for the design plan.')
        setTimeout(() => {
          setStep(1)
          setAnswers({ name: '', roomDetails: [], colors: [], timeline: '', budget: null })
          setForm({ email: '', phone: '' })
          setBudget(null)
          setBreakdown({})
          setSelectedMaterials([])
          setSuccessMsg('')
        }, 3000)
      } else {
        setErrorMsg(data.message || 'Submission failed')
      }
    } catch (err) {
      setErrorMsg('Server error')
      console.error(err)
    }
    setSubmitting(false)
  }

  const downloadPDF = () => {
    if (estimationId) window.open(`${API_URL}/budget/pdf/${estimationId}`, '_blank');
  };

  const variants = {
    enter: (direction) => ({ x: direction > 0? 300 : -300, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (direction) => ({ x: direction > 0? -300 : 300, opacity: 0 })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-white py-12 px-4">
      <div className="max-w-6xl w-full mx-auto">

        {!showGreeting && (
          <div className="mb-10">
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm font-medium text-gray-700">Step {step} of {totalSteps}</p>
              <p className="text-sm font-medium text-orange-600">{Math.round((step / totalSteps) * 100)}% Complete</p>
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-orange-500 to-orange-600 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${(step / totalSteps) * 100}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>
        )}

        {successMsg && (
          <div className="mb-6 bg-green-100 border-green-400 text-green-700 px-4 py-3 rounded-lg">
            {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg">
            {errorMsg}
          </div>
        )}

        <div className="bg-white rounded-3xl shadow-xl p-8 md:p-12 overflow-hidden min-h-[500px] flex items-center justify-center">
          <AnimatePresence mode="wait" custom={direction}>

            {showGreeting && (
              <motion.div key="greeting" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="text-center">
                <motion.h1 className="text-4xl md:text-5xl font-serif text-gray-900 mb-6">Nice to meet you, {answers.name}!</motion.h1>
                <motion.div initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.4, type: "spring", stiffness: 200 }}>
                  <span className="text-6xl">👋</span>
                </motion.div>
              </motion.div>
            )}

            {/* STEP 1 - Name */}
            {step === 1 &&!showGreeting && (
              <motion.div key="step1" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="text-center w-full">
                <h1 className="text-4xl md:text-5xl font-serif mb-4 text-gray-900">Let's get to know you</h1>
                <p className="text-gray-600 mb-10 text-lg">What should we call you?</p>
                <input
                  type="text"
                  placeholder="Your name"
                  className="border-b-2 border-gray-300 px-4 py-3 w-full max-w-md text-center text-xl outline-none focus:border-orange-500 transition-colors mx-auto block"
                  onChange={(e) => handleAnswer('name', e.target.value)}
                  value={answers.name || ''}
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && answers.name && nextStep()}
                />
                <motion.button onClick={nextStep} disabled={!answers.name} className="mt-10 bg-orange-500 hover:bg-orange-600 text-white px-12 py-4 rounded-xl disabled:bg-gray-300">
                  Next →
                </motion.button>
              </motion.div>
            )}

            {/* STEP 2 - Preferred Style */}
            {step === 2 && (
              <motion.div key="step2" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="text-center mb-8">
                  <h1 className="text-4xl font-serif mb-3 text-gray-900">What is your preferred design style?</h1>
                  <p className="text-gray-600 text-lg">Select the style that speaks to you the most.</p>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6 max-w-4xl mx-auto mb-10">
                  {[
                    { id: 'Modern', name: 'Modern', icon: '✨', desc: 'Sleek, simple, clean lines' },
                    { id: 'Minimalist', name: 'Minimalist', icon: '🌿', desc: 'Clean, simple, functional' },
                    { id: 'Contemporary', name: 'Contemporary', icon: '📐', desc: 'Fluid, current, elegant' },
                    { id: 'Scandinavian', name: 'Scandinavian', icon: '🪵', desc: 'Light, cozy, warm woods' },
                    { id: 'Industrial', name: 'Industrial', icon: '🧱', desc: 'Exposed brick, raw metals' },
                    { id: 'Classic', name: 'Classic', icon: '🏺', desc: 'Symmetry, rich details' }
                  ].map((styleOption) => {
                    const isSelected = answers.style === styleOption.id;
                    return (
                      <motion.button
                        key={styleOption.id}
                        onClick={() => handleAnswer('style', styleOption.id)}
                        className={`p-6 border-2 rounded-2xl text-center transition-all flex flex-col items-center justify-between h-48 hover:shadow-md ${
                          isSelected 
                            ? 'border-orange-500 bg-orange-50/50 ring-2 ring-orange-500' 
                            : 'border-gray-200 hover:border-orange-300'
                        }`}
                        whileHover={{ y: -4 }}
                      >
                        <span className="text-4xl mb-2">{styleOption.icon}</span>
                        <div>
                          <p className="font-bold text-gray-900 text-lg mb-1">{styleOption.name}</p>
                          <p className="text-xs text-gray-500">{styleOption.desc}</p>
                        </div>
                      </motion.button>
                    )
                  })}
                </div>
                <div className="flex justify-between max-w-4xl mx-auto">
                  <button onClick={prevStep} className="text-gray-600 px-6 py-2 hover:text-gray-900 font-medium">← Back</button>
                  <motion.button onClick={nextStep} disabled={!answers.style} className="bg-orange-500 hover:bg-orange-600 text-white px-10 py-3 rounded-xl font-semibold disabled:bg-gray-300">
                    Next →
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 3 - Colors */}
            {step === 3 && (
              <motion.div key="step3" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="text-center mb-8">
                  <h1 className="text-4xl font-serif mb-3 text-gray-900">Favorite colors?</h1>
                  <p className="text-gray-600">Choose up to 3 colors</p>
                </div>
                <div className="grid grid-cols-3 md:grid-cols-6 lg:grid-cols-9 gap-4 mb-10">
                  {[ { name: 'White', color: '#FFFFFF' }, { name: 'Cream', color: '#FFFDD0' }, { name: 'Beige', color: '#F5F5DC' }, { name: 'Taupe', color: '#483C32' }, { name: 'Gray', color: '#808080' }, { name: 'Charcoal', color: '#36454F' }, { name: 'Black', color: '#000000' }, { name: 'Navy', color: '#000080' }, { name: 'Sage', color: '#9DC183' }, { name: 'Olive', color: '#808000' }, { name: 'Terracotta', color: '#E2725B' }, { name: 'Blush', color: '#DE5D83' }, { name: 'Dusty Rose', color: '#BC8F8F' }, { name: 'Mustard', color: '#FFDB58' }, { name: 'Rust', color: '#B7410E' }, { name: 'Teal', color: '#008080' }, { name: 'Forest Green', color: '#228B22' }, { name: 'Burgundy', color: '#800020' }].map((color) => (
                    <motion.button
                      key={color.name}
                      onClick={() => handleMultiSelect('colors', color.name)}
                      className={`p-4 border-2 rounded-2xl transition-all ${(answers.colors || []).includes(color.name)? 'border-orange-500 ring-2 ring-orange-500' : 'border-gray-200 hover:border-orange-300'}`}
                    >
                      <div className="w-14 h-14 rounded-full mx-auto mb-2 border border-gray-200" style={{ backgroundColor: color.color }}></div>
                      <p className="text-sm font-medium">{color.name}</p>
                    </motion.button>
                  ))}
                </div>
                <div className="flex justify-between">
                  <button onClick={prevStep} className="text-gray-600 px-6 py-2 hover:text-gray-900 font-medium">← Back</button>
                  <motion.button onClick={nextStep} disabled={!answers.colors || answers.colors.length === 0} className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-xl disabled:bg-gray-300">
                    Next →
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 4 - Rooms + SQFT INPUT */}
            {step === 4 && (
              <motion.div key="step4" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="grid md:grid-cols-2 gap-10 items-start">
                  <div className="md:pt-16">
                    <h1 className="text-4xl md:text-5xl font-serif text-gray-900 mb-4 leading-tight">Which rooms & sizes?</h1>
                    <p className="text-gray-600 text-lg">Select rooms and enter sqft for each.</p>
                    <p className="text-orange-600 font-semibold mt-4">Total: {getTotalSqft()} sqft</p>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    {[
                      { id: 'Living Room', name: 'Living Room', icon: '🛋' },
                      { id: 'Dining Room', name: 'Dining Room', icon: '🍽' },
                      { id: 'Bedroom', name: 'Bedroom', icon: '🛏' },
                      { id: 'Nursery', name: 'Nursery', icon: '🎠' },
                      { id: 'Office', name: 'Office', icon: '💼' },
                      { id: 'Kitchen', name: 'Kitchen', icon: '🍳' },
                      { id: 'Bathroom', name: 'Bathroom', icon: '🛁' },
                      { id: 'Reading Room', name: 'Reading Room', icon: '📚' },
                      { id: 'Outdoor Space', name: 'Outdoor Space', icon: '⛱' },
                      { id: 'Entryway', name: 'Entryway', icon: '🚪' },
                      { id: 'Playroom', name: 'Playroom', icon: '🧸' },
                      { id: 'Other', name: 'Other', icon: '✨' },
                    ].map((room) => {
                      const roomData = (answers.roomDetails || []).find(r => r.id === room.id)
                      const count = roomData? roomData.count : 0
                      const sqft = roomData? roomData.sqft : 100
                      const isSelected = count > 0
                      return (
                        <motion.div key={room.id} className="flex flex-col items-center">
                          <motion.button
                            onClick={() => handleRoomToggle(room.id)}
                            className={`w-24 h-24 rounded-full flex-col items-center justify-center transition-all relative ${isSelected? 'bg-orange-200 ring-2 ring-orange-400' : 'bg-gray-100 hover:bg-gray-200'}`}
                          >
                            <span className="text-3xl mb-1">{room.icon}</span>
                            <span className="text-xs font-medium text-gray-700 text-center px-1">{room.name}</span>
                            {isSelected && <div className="absolute -top-1 -right-1 bg-orange-500 rounded-full w-6 h-6 flex items-center justify-center"><span className="text-white text-xs">✓</span></div>}
                          </motion.button>
                          {isSelected && (
                            <div className="flex flex-col items-center gap-2 mt-2 w-full">
                              <div className="flex items-center gap-2">
                                <button onClick={() => updateRoomCount(room.id, count - 1)} className="w-6 h-6 rounded-full bg-gray-200 hover:bg-gray-300">-</button>
                                <span className="text-sm font-medium w-4 text-center">{count}</span>
                                <button onClick={() => updateRoomCount(room.id, count + 1)} className="w-6 h-6 rounded-full bg-gray-200 hover:bg-gray-300">+</button>
                              </div>
                              <input
                                type="number"
                                value={sqft}
                                onChange={(e) => updateRoomSqft(room.id, e.target.value)}
                                className="w-full border-2 border-orange-300 rounded-lg px-2 py-1 text-center text-sm"
                                placeholder="Sqft"
                                min="10"
                              />
                            </div>
                          )}
                        </motion.div>
                      )
                    })}
                  </div>
                </div>
                <div className="flex justify-end items-center gap-6 mt-12">
                  <p className="text-sm font-medium text-gray-700">TOTAL: {getTotalRooms()} rooms, {getTotalSqft()} sqft</p>
                  <motion.button onClick={nextStep} disabled={getTotalRooms() === 0 || getTotalSqft() === 0} className="bg-orange-400 hover:bg-orange-500 text-white px-10 py-3 rounded-full font-medium disabled:bg-gray-300">
                    NEXT
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 5 - Timeline */}
            {step === 5 && (
              <motion.div key="step5" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="text-center mb-8">
                  <h1 className="text-4xl font-serif mb-3 text-gray-900">When do you want to start?</h1>
                </div>
                <div className="space-y-3 mb-10 max-w-md mx-auto">
                  {[{ label: 'ASAP', value: 'asap', icon: '🚀' }, { label: 'Within 1 month', value: '1-month', icon: '📅' }, { label: '1-3 months', value: '1-3-months', icon: '🗓' }, { label: 'Just browsing', value: 'browsing', icon: '🔍' }].map((option) => (
                    <motion.button
                      key={option.value}
                      onClick={() => handleAnswer('timeline', option.value)}
                      className={`w-full p-5 border-2 rounded-2xl text-left transition-all flex items-center gap-4 ${answers.timeline === option.value? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-orange-300'}`}
                    >
                      <span className="text-2xl">{option.icon}</span>
                      <p className="font-semibold text-gray-900">{option.label}</p>
                    </motion.button>
                  ))}
                </div>
                <div className="flex justify-between">
                  <button onClick={prevStep} className="text-gray-600 px-6 py-2 hover:text-gray-900 font-medium">← Back</button>
                  <motion.button onClick={nextStep} disabled={!answers.timeline} className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-xl disabled:bg-gray-300">
                    Next →
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 6 - Budget Select */}
            {step === 6 && (
              <motion.div key="step6" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="mb-6">
                  <h2 className="text-gray-700 text-lg mb-2">Tell us how much you'd like to invest in your space.</h2>
                </div>
                <div className="space-y-4">
                  {/* FIX: rendered from budgetLevels (server/DB-driven) instead of
                      a hardcoded budgetOptions array, so this always matches
                      whatever the admin has configured in Settings > Pricing. */}
                  {budgetLevels.map((level) => (
                    <motion.button
                      key={level.level}
                      onClick={() => handleAnswer('budget', level.level)}
                      className={`w-full p-4 border-b-2 text-left transition-all ${answers.budget === level.level? 'border-orange-500' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <h3 className="text-lg font-semibold text-gray-900">
                        {BUDGET_RANGE_TEXT[level.level] || ''} - {level.label}
                      </h3>
                    </motion.button>
                  ))}
                </div>
                <div className="flex justify-between items-center mt-12">
                  <button onClick={prevStep} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium">← BACK</button>
                  <motion.button
                    onClick={nextStep}
                    disabled={!answers.budget}
                    className="bg-gradient-to-r from-orange-400 to-orange-50 text-white px-10 py-3 rounded-lg font-semibold disabled:bg-gray-300"
                  >
                    Continue to Materials →
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 7 - Materials Selection */}
            {step === 7 && (
              <motion.div key="step7" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full">
                <div className="mb-6">
                  <h1 className="text-3xl font-serif mb-2 text-gray-900">Material Selection</h1>
                  <p className="text-gray-600">Choose the best materials for your space. Your selection will affect the final cost estimation.</p>
                </div>

                <div className="flex gap-6">
                  {/* Left Side - Materials */}
                  <div className="flex-1">
                    {/* Category Tabs */}
                    <div className="flex gap-2 mb-6 border-b border-gray-200 overflow-x-auto">
                      {['all', 'flooring', 'wall', 'ceiling', 'furniture', 'lighting', 'decor'].map(cat => (
                        <button
                          key={cat}
                          onClick={() => setMaterialFilterCat(cat)}
                          className={`px-4 py-2 font-medium whitespace-nowrap transition ${
                            materialFilterCat === cat 
                              ? 'bg-orange-600 text-white rounded-t-lg' 
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          {cat === 'all' ? 'All Materials' : cat === 'decor' ? 'Decor & Accessories' : cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </button>
                      ))}
                    </div>

                    {/* Materials by Category */}
                    <div className="space-y-8 max-h-[600px] overflow-y-auto pr-2">
                      {['flooring', 'wall', 'ceiling', 'furniture', 'lighting', 'decor'].map(category => {
                        const categoryMaterials = materials.filter(m => m.category === category);
                        if (materialFilterCat !== 'all' && materialFilterCat !== category) return null;
                        if (categoryMaterials.length === 0) return null;
                        
                        return (
                          <div key={category}>
                            <h3 className="text-lg font-semibold text-gray-900 mb-3 capitalize flex items-center gap-2">
                              <span>
                                {category === 'flooring' ? '🪵' : category === 'wall' ? '🧱' : category === 'ceiling' ? '🏠' : 
                                 category === 'furniture' ? '🪑' : category === 'lighting' ? '💡' : '🎨'}
                              </span>
                              {category === 'decor' ? 'Decor & Accessories' : `${category.charAt(0).toUpperCase() + category.slice(1)} Materials`}
                            </h3>
                            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                              {categoryMaterials.map(mat => {
                                const selected = selectedMaterials.find(s => s.id === mat.id);
                                const isSelected = selected && selected.qty > 0;
                                
                                return (
                                  <div
                                    key={mat.id}
                                    onClick={() => {
                                      if (!isSelected) handleMaterialChange(mat.id, 1);
                                    }}
                                    className={`border-2 rounded-xl overflow-hidden cursor-pointer transition-all ${
                                      isSelected ? 'border-orange-600 ring-2 ring-orange-200' : 'border-gray-200 hover:border-gray-300'
                                    }`}
                                  >
                                    {mat.image_url ? (
                                      <div className="relative">
                                        <img 
                                          src={`http://localhost:5000${mat.image_url}`} 
                                          alt={mat.name} 
                                          className="w-full h-32 object-cover" 
                                        />
                                        {isSelected && (
                                          <div className="absolute top-2 right-2 bg-orange-600 rounded-full w-6 h-6 flex items-center justify-center">
                                            <span className="text-white text-xs">✓</span>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="w-full h-32 bg-gray-100 flex items-center justify-center text-gray-400 text-xs">
                                        No Image
                                      </div>
                                    )}
                                    <div className="p-3">
                                      <h4 className="font-semibold text-gray-900 text-sm mb-1">{mat.name}</h4>
                                      {mat.description && (
                                        <p className="text-xs text-gray-600 mb-2 line-clamp-2">{mat.description}</p>
                                      )}
                                      <p className="text-sm font-bold text-orange-600">
                                        Rs. {mat.price_per_unit.toLocaleString()} / {mat.unit}
                                      </p>
                                      {isSelected && (
                                        <input
                                          type="number"
                                          placeholder="Qty"
                                          value={selected.qty}
                                          onClick={(e) => e.stopPropagation()}
                                          onChange={e => handleMaterialChange(mat.id, e.target.value)}
                                          className="w-full mt-2 border-2 border-orange-600 p-1 rounded text-center text-sm"
                                          min="1"
                                        />
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-between items-center mt-8">
                      <button onClick={prevStep} className="text-gray-600 px-6 py-2 hover:text-gray-900 font-medium">← Back</button>
                      <div className="flex gap-3">
                       
                        <motion.button
                          onClick={handleCalculateBudget}
                          disabled={loading || selectedMaterials.filter(m => m.qty > 0).length === 0}
                          className="bg-orange-600 hover:bg-orange-700 text-white px-8 py-3 rounded-lg font-semibold disabled:bg-gray-300"
                        >
                          {loading? 'Calculating...' : 'Next: Cost Summary →'}
                        </motion.button>
                      </div>
                    </div>
                  </div>

                  {/* Right Side - Selection Summary */}
                  <div className="w-80 space-y-4">
                    <div className="bg-orange-50 rounded-2xl p-5 border border-green-200">
                      <h3 className="font-bold text-gray-900 mb-4">Selection Summary</h3>
                      {['flooring', 'wall', 'ceiling', 'furniture', 'lighting', 'decor'].map(cat => {
                        const selected = selectedMaterials.find(m => {
                          const mat = materials.find(x => x.id === m.id);
                          return mat?.category === cat && m.qty > 0;
                        });
                        if (!selected) return null;
                        const mat = materials.find(x => x.id === selected.id);
                        return (
                          <div key={cat} className="mb-3 pb-3 border-b border-green-200 last:border-0">
                            <p className="text-xs text-gray-600 capitalize mb-1">{cat === 'decor' ? 'Decor' : cat}</p>
                            <div className="flex justify-between items-start">
                              <p className="font-semibold text-gray-900 text-sm">{mat?.name}</p>
                              <p className="text-sm text-gray-700">Rs. {mat?.price_per_unit.toLocaleString()} / {mat?.unit}</p>
                            </div>
                          </div>
                        );
                      })}
                      
                      {selectedMaterials.filter(m => m.qty > 0).length > 0 && (
                        <>
                          <div className="border-t-2 border-orange-300 pt-3 mt-3">
                            <div className="flex justify-between items-center mb-2">
                              <p className="text-sm font-semibold text-gray-700">Estimated Material Cost</p>
                            </div>
                            <p className="text-2xl font-bold text-orange-600">
                              Rs. {selectedMaterials.reduce((sum, m) => {
                                const mat = materials.find(x => x.id === m.id);
                                if (!mat) return sum;
                                const qty = mat.unit === 'sqft' ? getTotalSqft() * m.qty : m.qty;
                                return sum + (mat.price_per_unit || 0) * qty;
                              }, 0).toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-blue-50 rounded-lg p-3 mt-3">
                            <p className="text-xs text-blue-800">
                              ℹ️ Note: Final cost may vary based on brand, quality and labor charges.
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="bg-yellow-50 rounded-2xl p-5 border-yellow-200">
                      <h3 className="font-bold text-gray-900 mb-3">Tips</h3>
                      <ul className="space-y-2 text-sm text-gray-700">
                        <li className="flex items-start gap-2">
                          <span className="text-orange-600">✓</span> High quality materials last longer
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-orange-600">✓</span> Consider maintenance cost
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-orange-600">✓</span> Balance budget and quality
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-orange-600">✓</span> Get expert recommendation
                        </li>
                      </ul>
                      
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 8 - Budget Result */}
            {step === 8 && (
              <motion.div key="step8" custom={direction} variants={variants} initial="enter" animate="center" exit="exit" className="w-full max-w-5xl mx-auto">
                <div className="text-center mb-8">
                  <h2 className="text-gray-600 text-lg mb-2">Your Estimated Budget</h2>
                  <h1 className="text-5xl md:text-6xl font-serif text-orange-600 mb-2">
                    Rs. {budget?.toLocaleString() || '0'}
                  </h1>
                  <p className="text-gray-600 text-lg">
                    {/* FIX: uses breakdown.budget_level (the label the server
                        actually applied) instead of looking it up again from
                        a local hardcoded budgetOptions array. */}
                    Based on {getTotalRooms()} rooms ({getTotalSqft()} sqft) and {breakdown.budget_level}
                  </p>
                </div>

                {/* FIX: Replaced the two-column pie-chart + list layout with a
                    single centered column: a stacked horizontal bar (with
                    legend) on top, and an itemized receipt-style card below.
                    Room base cost row only renders when breakdown.room_base
                    is present and greater than 0. */}
                <div className="max-w-2xl mx-auto mb-8">
                  <div className="bg-gray-50 rounded-2xl p-6 md:p-8">
                    {/* Stacked Horizontal Bar */}
                    <div className="flex h-7 rounded-lg overflow-hidden mb-4">
                      <div
                        className="bg-green-500"
                        style={{ width: `${budget ? ((breakdown.materials / budget) * 100).toFixed(1) : 0}%` }}
                      ></div>
                      <div
                        className="bg-amber-500"
                        style={{ width: `${budget ? ((breakdown.labor / budget) * 100).toFixed(1) : 0}%` }}
                      ></div>
                      <div
                        className="bg-indigo-500"
                        style={{ width: `${budget ? (((breakdown.room_base || 0) / budget) * 100).toFixed(1) : 0}%` }}
                      ></div>
                      {breakdown.tax > 0 && (
                        <div
                          className="bg-orange-500"
                          style={{ width: `${budget ? ((breakdown.tax / budget) * 100).toFixed(1) : 0}%` }}
                        ></div>
                      )}
                    </div>

                    {/* Legend */}
                    <div className="flex flex-wrap gap-x-6 gap-y-2 justify-center mb-8 text-sm">
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                        Materials {budget ? ((breakdown.materials / budget) * 100).toFixed(0) : 0}%
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                        Labor {budget ? ((breakdown.labor / budget) * 100).toFixed(0) : 0}%
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                        Room base {budget ? (((breakdown.room_base || 0) / budget) * 100).toFixed(0) : 0}%
                      </span>
                      {breakdown.tax > 0 && (
                        <span className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                          Tax {breakdown.tax_percentage !== undefined ? breakdown.tax_percentage : 10}%
                        </span>
                      )}
                    </div>

                    {/* Itemized Receipt */}
                    <div className="bg-white rounded-xl border border-gray-200 p-5">
                      <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded bg-green-500"></span>
                          <p className="text-gray-700">Materials Cost</p>
                        </div>
                        <p className="font-semibold text-gray-900">Rs. {breakdown.materials?.toLocaleString()}</p>
                      </div>
                      <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded bg-amber-500"></span>
                          <p className="text-gray-700">Labor ({laborDays} days)</p>
                        </div>
                        <p className="font-semibold text-gray-900">Rs. {breakdown.labor?.toLocaleString()}</p>
                      </div>
                      <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded bg-indigo-500"></span>
                          <p className="text-gray-700">Room Base Cost</p>
                        </div>
                        <p className="font-semibold text-gray-900">Rs. {(breakdown.room_base || 0).toLocaleString()}</p>
                      </div>
                      <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                        <p className="text-gray-700">Subtotal</p>
                        <p className="font-semibold text-gray-900">Rs. {breakdown.subtotal?.toLocaleString()}</p>
                      </div>
                      {breakdown.tax > 0 && (
                        <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded bg-orange-500"></span>
                            <p className="text-gray-700">Tax {breakdown.tax_percentage !== undefined ? breakdown.tax_percentage : 10}%</p>
                          </div>
                          <p className="font-semibold text-gray-900">Rs. {breakdown.tax?.toLocaleString()}</p>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-4 mt-2 border-t-2 border-orange-300">
                        <p className="text-lg font-bold text-gray-900">Total Estimate</p>
                        <p className="text-2xl font-bold text-orange-600">Rs. {budget?.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {!user && (
                  <div className="bg-orange-50 rounded-2xl p-6 mb-8">
                    <h3 className="text-xl font-semibold mb-4 text-gray-900">Get your detailed design plan</h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <input
                        type="email"
                        placeholder="Email address *"
                        className="px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-orange-500"
                        value={form.email}
                        onChange={(e) => setForm({...form, email: e.target.value })}
                        required
                      />
                      <input
                        type="tel"
                        placeholder="Phone number"
                        className="px-4 py-3 border-2 border-gray-200 rounded-xl outline-none focus:border-orange-500"
                        value={form.phone}
                        onChange={(e) => setForm({...form, phone: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {user && (
                  <div className="bg-green-50 rounded-2xl p-6 mb-8">
                    <p className="text-green-800">
                      Submitting as <strong>{user.email}</strong>. We'll send the design plan here.
                    </p>
                  </div>
                )}

                <div className="flex justify-between items-center gap-4">
                  <button onClick={() => setStep(7)} className="text-gray-600 px-6 py-3 hover:text-gray-900 font-medium">← BACK</button>
                  <div className="flex gap-3">
                    <button
                      onClick={downloadPDF}
                      className="bg-gray-800 text-white px-6 py-3 rounded-xl font-semibold hover:bg-black"
                    >
                      📄 Download PDF
                    </button>
                    <motion.button
                      onClick={handleGetPlan}
                      className="bg-orange-500 hover:bg-orange-600 text-white px-12 py-4 rounded-xl font-semibold shadow-lg"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      Get My Design Plan →
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default StyleQuiz