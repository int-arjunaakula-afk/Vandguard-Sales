/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  Building2, 
  UserCircle, 
  LayoutDashboard, 
  Settings2, 
  Sparkles, 
  ChevronRight, 
  AlertTriangle,
  CheckCircle2,
  Key,
  LogOut
} from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import { Day, Agent, Office, DAYS, OFFICES_NAMES, INDIAN_NAMES } from './types';

// --- Utilities ---

const generateInitialData = (): Office[] => {
  return OFFICES_NAMES.map((officeName, officeIdx) => {
    const agents: Agent[] = INDIAN_NAMES.map((name, agentIdx) => {
      // Intentionally imbalanced: 50% chance of Sunday off
      const isSundayHeavy = Math.random() > 0.5;
      let offDay: Day;
      if (isSundayHeavy) {
        offDay = 'Sunday';
      } else {
        offDay = DAYS[Math.floor(Math.random() * 6)]; // Mon-Sat
      }
      
      return {
        id: `${officeIdx}-${agentIdx}`,
        name,
        offDay
      };
    });
    return {
      id: `office-${officeIdx}`,
      name: officeName,
      agents
    };
  });
};

const getDayColor = (day: Day) => {
  const colors: Record<Day, string> = {
    'Monday': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    'Tuesday': 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    'Wednesday': 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    'Thursday': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    'Friday': 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    'Saturday': 'bg-pink-500/20 text-pink-400 border-pink-500/30',
    'Sunday': 'bg-red-500/20 text-red-400 border-red-500/30',
  };
  return colors[day];
};

const getStatusColor = (count: number) => {
  if (count > 4) return 'text-red-500';
  if (count > 3) return 'text-amber-500';
  return 'text-emerald-500';
};

const getStatusBg = (count: number) => {
  if (count > 4) return 'bg-red-500/10 border-red-500/20';
  if (count > 3) return 'bg-amber-500/10 border-amber-500/20';
  return 'bg-emerald-500/10 border-emerald-500/20';
};

// --- Components ---

export default function App() {
  const [role, setRole] = useState<'cluster' | 'manager' | 'agent'>('cluster');
  const [offices, setOffices] = useState<Office[]>([]);
  const [apiKey, setApiKey] = useState('');
  const [selectedOfficeId, setSelectedOfficeId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [isRebalancing, setIsRebalancing] = useState(false);
  const [rebalanceResult, setRebalanceResult] = useState<{before: any, after: any} | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setOffices(generateInitialData());
  }, []);

  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => setErrorMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  const updateAgentOffDay = (officeId: string, agentId: string, newOffDay: Day) => {
    setOffices(prev => prev.map(office => {
      if (office.id !== officeId) return office;
      return {
        ...office,
        agents: office.agents.map(agent => 
          agent.id === agentId ? { ...agent, offDay: newOffDay } : agent
        )
      };
    }));
  };

  const handleRebalance = async (officeId: string) => {
    if (!apiKey) {
      setErrorMessage('Please enter a Gemini API Key first.');
      return;
    }

    const office = offices.find(o => o.id === officeId);
    if (!office) return;

    setIsRebalancing(true);
    setRebalanceResult(null);
    setErrorMessage(null);

    try {
      const ai = new GoogleGenAI({ apiKey });

      const currentDistribution = DAYS.reduce((acc, day) => {
        acc[day] = office.agents.filter(a => a.offDay === day).length;
        return acc;
      }, {} as Record<string, number>);

      const prompt = `
        You are a workforce optimization AI. 
        Current roster for office "${office.name}":
        ${JSON.stringify(office.agents.map(a => ({ id: a.id, name: a.name, offDay: a.offDay })))}

        Task: Redistribute the "offDay" for these 20 agents as evenly as possible across Monday to Sunday.
        Constraints:
        1. Each day should have 2-3 agents off (20/7 is approx 2.8).
        2. Sunday should NOT be overloaded (max 3 agents).
        3. Return ONLY a JSON array of objects with "id" and "newOffDay".
        4. Do not include markdown formatting or any text other than the JSON.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text.trim();
      const newAssignments: { id: string, newOffDay: Day }[] = JSON.parse(responseText);

      const newOffices = offices.map(o => {
        if (o.id !== officeId) return o;
        return {
          ...o,
          agents: o.agents.map(agent => {
            const assignment = newAssignments.find(a => a.id === agent.id);
            return assignment ? { ...agent, offDay: assignment.newOffDay } : agent;
          })
        };
      });

      const newDistribution = DAYS.reduce((acc, day) => {
        const targetOffice = newOffices.find(o => o.id === officeId);
        acc[day] = targetOffice?.agents.filter(a => a.offDay === day).length || 0;
        return acc;
      }, {} as Record<string, number>);

      setRebalanceResult({ before: currentDistribution, after: newDistribution });
      setOffices(newOffices);
    } catch (error) {
      console.error('Rebalance failed:', error);
      setErrorMessage('AI Rebalance failed. Please check your API key and try again.');
    } finally {
      setIsRebalancing(false);
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto">
      {/* Header & API Key */}
      <header className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="text-blue-500" />
            Vanguard Sales <span className="text-zinc-500 font-normal">| Rostering</span>
          </h1>
          <p className="text-zinc-400 text-sm mt-1">3-Layer Workforce Management System</p>
        </div>

        <div className="flex items-center gap-2 bg-zinc-900 p-2 rounded-lg border border-zinc-800">
          <Key size={16} className="text-zinc-500 ml-2" />
          <input 
            type="password" 
            placeholder="Gemini API Key" 
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="bg-transparent border-none focus:ring-0 text-sm w-48 placeholder:text-zinc-600"
          />
        </div>
      </header>

      {/* Role Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex gap-2 bg-zinc-900 p-1 rounded-xl border border-zinc-800 w-fit">
          {[
            { id: 'cluster', label: 'Cluster Head', icon: LayoutDashboard },
            { id: 'manager', label: 'Office Manager', icon: Settings2 },
            { id: 'agent', label: 'Sales Agent', icon: UserCircle },
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setRole(r.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                role === r.id 
                  ? 'bg-blue-600 text-white shadow-lg' 
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <r.icon size={16} />
              {r.label}
            </button>
          ))}
        </div>

        <AnimatePresence>
          {errorMessage && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-red-500/10 border border-red-500/20 px-4 py-2 rounded-lg flex items-center gap-2 text-red-400 text-sm"
            >
              <AlertTriangle size={14} />
              {errorMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Content */}
      <main>
        <AnimatePresence mode="wait">
          {role === 'cluster' && (
            <motion.div
              key="cluster"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <ClusterHeadView offices={offices} />
            </motion.div>
          )}

          {role === 'manager' && (
            <motion.div
              key="manager"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <OfficeManagerView 
                offices={offices} 
                selectedOfficeId={selectedOfficeId}
                setSelectedOfficeId={setSelectedOfficeId}
                onUpdateOffDay={updateAgentOffDay}
                onRebalance={handleRebalance}
                isRebalancing={isRebalancing}
                rebalanceResult={rebalanceResult}
              />
            </motion.div>
          )}

          {role === 'agent' && (
            <motion.div
              key="agent"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <SalesAgentView 
                offices={offices}
                selectedAgentId={selectedAgentId}
                setSelectedAgentId={setSelectedAgentId}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

// --- Sub-Views ---

function ClusterHeadView({ offices }: { offices: Office[] }) {
  const clusterTotals = useMemo(() => {
    const totals: Record<Day, number> = DAYS.reduce((acc, day) => ({ ...acc, [day]: 0 }), {} as any);
    offices.forEach(office => {
      office.agents.forEach(agent => {
        totals[agent.offDay]++;
      });
    });
    return totals;
  }, [offices]);

  return (
    <div className="space-y-8">
      {/* Cluster Summary */}
      <div className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6">
        <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
          <Users className="text-blue-500" size={20} />
          Cluster-wide Weekly Off Distribution
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-7 gap-4">
          {DAYS.map(day => (
            <div key={day} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 text-center">
              <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1 font-medium">{day.slice(0, 3)}</div>
              <div className="text-2xl font-bold text-blue-400">{clusterTotals[day]}</div>
              <div className="text-[10px] text-zinc-600">Total Agents</div>
            </div>
          ))}
        </div>
      </div>

      {/* Office Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {offices.map(office => {
          const officeTotals = DAYS.reduce((acc, day) => {
            acc[day] = office.agents.filter(a => a.offDay === day).length;
            return acc;
          }, {} as Record<Day, number>);

          return (
            <div key={office.id} className="bg-zinc-900 rounded-2xl border border-zinc-800 p-5 hover:border-zinc-700 transition-colors">
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-zinc-200">{office.name}</h3>
                <span className="text-xs bg-zinc-800 text-zinc-400 px-2 py-1 rounded-md">20 Agents</span>
              </div>
              <div className="space-y-3">
                {DAYS.map(day => (
                  <div key={day} className="flex items-center gap-3">
                    <div className="w-8 text-[10px] text-zinc-500 font-mono uppercase">{day.slice(0, 3)}</div>
                    <div className="flex-1 h-2 bg-zinc-950 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${
                          officeTotals[day] > 4 ? 'bg-red-500' : officeTotals[day] > 3 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${(officeTotals[day] / 10) * 100}%` }}
                      />
                    </div>
                    <div className={`text-xs font-bold w-4 text-right ${getStatusColor(officeTotals[day])}`}>
                      {officeTotals[day]}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OfficeManagerView({ 
  offices, 
  selectedOfficeId, 
  setSelectedOfficeId,
  onUpdateOffDay,
  onRebalance,
  isRebalancing,
  rebalanceResult
}: { 
  offices: Office[], 
  selectedOfficeId: string | null,
  setSelectedOfficeId: (id: string) => void,
  onUpdateOffDay: (oId: string, aId: string, day: Day) => void,
  onRebalance: (id: string) => void,
  isRebalancing: boolean,
  rebalanceResult: {before: any, after: any} | null
}) {
  const selectedOffice = offices.find(o => o.id === selectedOfficeId);
  
  const officeTotals = useMemo(() => {
    if (!selectedOffice) return null;
    return DAYS.reduce((acc, day) => {
      acc[day] = selectedOffice.agents.filter(a => a.offDay === day).length;
      return acc;
    }, {} as Record<Day, number>);
  }, [selectedOffice]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
        <div className="flex items-center gap-4">
          <Building2 className="text-zinc-500" />
          <select 
            value={selectedOfficeId || ''} 
            onChange={(e) => setSelectedOfficeId(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none min-w-[200px]"
          >
            <option value="" disabled>Select Office</option>
            {offices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>

        {selectedOffice && (
          <button
            onClick={() => onRebalance(selectedOffice.id)}
            disabled={isRebalancing}
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-6 py-2 rounded-lg text-sm font-bold shadow-lg shadow-blue-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRebalancing ? (
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
            ) : (
              <Sparkles size={16} />
            )}
            {isRebalancing ? 'AI Rebalancing...' : 'Rebalance with AI'}
          </button>
        )}
      </div>

      {selectedOffice && officeTotals && (
        <>
          {/* Live Counters */}
          <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
            {DAYS.map(day => (
              <div key={day} className={`p-3 rounded-xl border text-center transition-all ${getStatusBg(officeTotals[day])}`}>
                <div className="text-[10px] text-zinc-500 uppercase font-bold mb-1">{day.slice(0, 3)}</div>
                <div className={`text-xl font-bold ${getStatusColor(officeTotals[day])}`}>{officeTotals[day]}</div>
              </div>
            ))}
          </div>

          {/* AI Result Summary */}
          {rebalanceResult && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-emerald-500/10 border border-emerald-500/20 p-6 rounded-xl space-y-4"
            >
              <div className="flex items-center gap-4">
                <div className="bg-emerald-500 p-2 rounded-full">
                  <CheckCircle2 size={20} className="text-zinc-950" />
                </div>
                <div>
                  <h4 className="text-emerald-400 font-bold text-sm">AI Rebalance Complete</h4>
                  <p className="text-emerald-500/70 text-xs">Roster has been optimized for even distribution.</p>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 pt-2 border-t border-emerald-500/20">
                {DAYS.map(day => (
                  <div key={day} className="text-center">
                    <div className="text-[8px] text-zinc-500 uppercase font-bold">{day.slice(0, 3)}</div>
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-[10px] text-zinc-600 line-through">{rebalanceResult.before[day]}</span>
                      <ChevronRight size={8} className="text-zinc-700" />
                      <span className="text-xs font-bold text-emerald-400">{rebalanceResult.after[day]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Agent Table */}
          <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-950/50 border-b border-zinc-800">
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Agent Name</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider">Current Off Day</th>
                  <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-wider text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800 font-mono">
                {selectedOffice.agents.map(agent => (
                  <tr key={agent.id} className="hover:bg-zinc-800/50 transition-colors">
                    <td className="px-6 py-4 text-sm text-zinc-200">{agent.name}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold border ${getDayColor(agent.offDay)}`}>
                        {agent.offDay}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <select 
                        value={agent.offDay}
                        onChange={(e) => onUpdateOffDay(selectedOffice.id, agent.id, e.target.value as Day)}
                        className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                      >
                        {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!selectedOffice && (
        <div className="h-64 flex flex-col items-center justify-center text-zinc-600 border-2 border-dashed border-zinc-800 rounded-2xl">
          <Building2 size={48} className="mb-4 opacity-20" />
          <p>Select an office to manage its roster</p>
        </div>
      )}
    </div>
  );
}

function SalesAgentView({ 
  offices,
  selectedAgentId,
  setSelectedAgentId
}: { 
  offices: Office[],
  selectedAgentId: string | null,
  setSelectedAgentId: (id: string) => void
}) {
  const allAgents = useMemo(() => offices.flatMap(o => o.agents), [offices]);
  const selectedAgent = allAgents.find(a => a.id === selectedAgentId);
  const agentOffice = offices.find(o => o.agents.some(a => a.id === selectedAgentId));

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="bg-zinc-900 p-8 rounded-3xl border border-zinc-800 text-center shadow-2xl">
        <div className="w-20 h-20 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-blue-500/20">
          <UserCircle size={40} className="text-blue-500" />
        </div>
        
        <h2 className="text-xl font-bold mb-2">Agent Access Portal</h2>
        <p className="text-zinc-500 text-sm mb-8">Select your profile to view your weekly off schedule</p>

        <div className="space-y-4">
          <select 
            value={selectedAgentId || ''} 
            onChange={(e) => setSelectedAgentId(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="" disabled>Search your name...</option>
            {allAgents.sort((a, b) => a.name.localeCompare(b.name)).map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>

          <AnimatePresence>
            {selectedAgent && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 pt-8 border-t border-zinc-800"
              >
                <div className="text-xs text-zinc-500 uppercase tracking-widest mb-1 font-bold">Assigned Off Day</div>
                <div className={`text-3xl font-black mb-4 ${getDayColor(selectedAgent.offDay).split(' ')[1]}`}>
                  {selectedAgent.offDay}
                </div>
                <div className="flex items-center justify-center gap-2 text-zinc-400 text-xs">
                  <Building2 size={14} />
                  {agentOffice?.name} Office
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="bg-blue-500/5 border border-blue-500/10 p-4 rounded-xl flex gap-3 items-start">
        <AlertTriangle size={16} className="text-blue-500 mt-0.5" />
        <p className="text-[10px] text-zinc-500 leading-relaxed">
          Note: Off days are assigned by your Office Manager. If you wish to request a change, please contact your supervisor directly. This view is read-only.
        </p>
      </div>
    </div>
  );
}

