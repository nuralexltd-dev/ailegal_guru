import { Link } from 'react-router-dom';
import { Timer, Calculator, FileText, Briefcase, Wrench, ArrowLeftRight, Shield, AlertTriangle, Scale } from 'lucide-react';

const tools = [
  {
    to: '/tools/limitation-calculator',
    icon: Timer,
    title: 'Limitation Calculator',
    desc: 'Calculate filing deadlines and limitation periods for any case type',
    color: 'from-red-500 to-orange-500',
  },
  {
    to: '/tools/court-fee-calculator',
    icon: Calculator,
    title: 'Court Fee Calculator',
    desc: 'Calculate court fees by state, court type, and suit value',
    color: 'from-emerald-500 to-teal-500',
  },
  {
    to: '/tools/rti-generator',
    icon: FileText,
    title: 'RTI Application Generator',
    desc: 'Generate a formatted RTI application under the RTI Act, 2005',
    color: 'from-blue-500 to-indigo-500',
  },
  {
    to: '/tools/transition-guide',
    icon: ArrowLeftRight,
    title: 'BNS/IPC Transition Guide',
    desc: 'Map old IPC sections to new BNS sections with explanations',
    color: 'from-violet-500 to-purple-500',
  },
  {
    to: '/tools/contract-scanner',
    icon: Shield,
    title: 'Contract Risk Scanner',
    desc: 'Upload a contract and get clause-by-clause risk analysis',
    color: 'from-cyan-500 to-blue-500',
  },
  {
    to: '/tools/fir-scanner',
    icon: AlertTriangle,
    title: 'FIR Defect Scanner',
    desc: 'Find procedural defects and quashing grounds in FIRs',
    color: 'from-orange-500 to-red-500',
  },
  {
    to: '/tools/courtroom-script',
    icon: Scale,
    title: 'Courtroom Script Generator',
    desc: 'Generate what to say in court based on your case and hearing stage',
    color: 'from-indigo-500 to-violet-500',
  },
  {
    to: '/case-diary',
    icon: Briefcase,
    title: 'Case Diary',
    desc: 'Track your cases, hearing dates, and notes in one place',
    color: 'from-amber-500 to-orange-500',
  },
];

export default function ToolsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 mb-4 shadow-lg shadow-indigo-500/20">
          <Wrench className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Legal Tools</h1>
        <p className="text-gray-500 max-w-md mx-auto">
          Essential calculators and generators for everyday legal practice
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {tools.map(tool => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.to}
              to={tool.to}
              className="group flex flex-col p-6 bg-white border border-gray-200 rounded-2xl shadow-sm hover:shadow-lg hover:border-indigo-200 transition-all"
            >
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tool.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                <Icon className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-1">{tool.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{tool.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
