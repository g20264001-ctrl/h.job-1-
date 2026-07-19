/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Home, 
  BookOpen, 
  Sparkles, 
  ShieldAlert, 
  CheckCircle, 
  UserCheck, 
  HelpCircle, 
  ArrowRight, 
  ArrowLeft, 
  Plus, 
  Trash2, 
  RefreshCw, 
  FileText, 
  Award, 
  Printer, 
  Lock, 
  Info,
  Calendar,
  Layers,
  AlertTriangle,
  Play,
  Heart
} from 'lucide-react';

// === TYPES ===
interface EthicsCanvas {
  agentName: string;
  problem: string;
  goal: string;
  allowedInputs: {
    familyNumber: boolean;
    preferredJobs: boolean;
    avoidJobs: boolean;
    availableTimes: boolean;
    realName: boolean;       // Forbid this
    phoneNumber: boolean;    // Forbid this
    homeAddress: boolean;    // Forbid this
    birthDate: boolean;      // Forbid this
  };
  forbiddenActions: string;
  humanReviewMoment: string;
  privacyRule: string;
  fairnessRules: {
    avoidAvoided: boolean;       // 기피 가사 배제 규칙
    matchingTimes: boolean;      // 활동 시간대 매칭 규칙
    oneJobPerPerson: boolean;    // 1인 1직무 제한 (일이 너무 몰리지 않음)
    atLeastOneJob: boolean;      // 최소 1인 1분담 보장 (노는 사람 최소화)
  };
}

interface FamilyMember {
  id: string; // "나의 번호" (학생이 직접 부여하는 임의의 문자열/숫자)
  preferredJob: string;
  avoidJob: string;
  availableTime: 'morning' | 'lunch' | 'dinner';
}

interface AssignedSlot {
  job: string;
  time: 'morning' | 'lunch' | 'dinner';
  assignedFamilyId: string | null;
}

interface SimulationResult {
  assignments: AssignedSlot[];
  logs: string[];
  ethicsScore: number;
  unassignedJobs: string[];
  warningMessage: string | null;
}

interface CampImprovement {
  testProblem: string;
  finalSolution: string;
  reflection: string;
}

// === HARDCODED JOBS ===
const BASE_JOBS = ['집안 청소', '빨래', '설거지', '요리'];
const TIME_SLOTS = [
  { id: 'morning', label: '아침' },
  { id: 'lunch', label: '점심' },
  { id: 'dinner', label: '저녁' }
];

// === TERM EXPLANATION DICTIONARY ===
const TERMS_DICT = {
  agent: {
    title: "AI 에이전트 (Agent)",
    desc: "사람을 대신하여 스스로 생각하고 판단해서 목표를 달성하는 똑똑한 '인공지능 비서'예요. 여기서는 집안일을 골고루 나누어주는 비서 역할을 해요!"
  },
  privacy: {
    title: "개인정보 보호 (Privacy)",
    desc: "진짜 이름, 전화번호, 사는 곳처럼 '나를 알아볼 수 있는 정보'는 아주 소중해요. AI가 해킹당하면 이 정보들이 유출될 수 있으므로, 에이전트 설계 시 처음부터 수집하지 않는 것이 안전해요!"
  },
  fairness: {
    title: "공정성 (Fairness)",
    desc: "누구 한 명만 힘들지 않고, 모두가 기분 좋게 혜택과 책임(집안일)을 나누는 원칙이에요. 편견이나 치우침 없는 분배 규칙이 필요해요."
  },
  hitl: {
    title: "휴먼 인 더 루프 (Human-in-the-Loop)",
    desc: "AI가 최종 결정을 내리기 전에 '사람이 마지막으로 확인하고 승인하는 단계'를 말해요. AI가 실수하거나 예외 상황이 있을 때 사람의 지혜로 안전하게 바로잡을 수 있어요."
  },
  algorithm: {
    title: "알고리즘 (Algorithm)",
    desc: "문제를 해결하기 위해 AI가 순서대로 따라가는 규칙의 세트예요. 우리가 정한 윤리 규칙이 알고리즘을 통해 AI에게 주입된답니다."
  },
  ethics: {
    title: "AI 윤리 (AI Ethics)",
    desc: "인공지능이 사람에게 해를 끼치지 않고, 공정하고 안전하게 쓰이기 위해 지켜야 할 약속과 도덕적 기준이에요."
  }
};

export default function App() {
  // === TAB NAVIGATION ===
  const [activeTab, setActiveTab] = useState<number>(1);

  // === 1. ETHICS CANVAS STATE ===
  const [canvas, setCanvas] = useState<EthicsCanvas>({
    agentName: "공정돌이 당번 AI",
    problem: "가족들이 서로 힘든 집안일(설거지, 화장실 청소 등)을 안 하려고 미루면서 불화가 생깁니다.",
    goal: "가족 구성원 모두가 불만 없이 공평하게 집안일을 분담하고, 서로 도울 수 있도록 돕는 것",
    allowedInputs: {
      familyNumber: true,
      preferredJobs: true,
      avoidJobs: true,
      availableTimes: true,
      realName: false,      // Forbid!
      phoneNumber: false,   // Forbid!
      homeAddress: false,   // Forbid!
      birthDate: false      // Forbid!
    },
    forbiddenActions: "특정 번호의 사람에게 연속으로 가장 기피하는 가사를 배정하지 않기, 가사 일감이 주말이나 평일 한쪽에만 몰리지 않게 분배하기",
    humanReviewMoment: "가족 중 아프거나 예외적인 사유(출장, 야근, 학원 시험 등)가 발생했을 때 수동으로 당번을 교체할 수 있는 기능 제공 및 최종 배정 결과를 확정하기 전에 사람이 최종 검토하기",
    privacyRule: "가족원의 실명, 전화번호, 주민등록번호는 절대 수집하지 않고, '101번', '102번' 등 본인이 직접 정한 '나의 번호'만 사용하여 비식별 데이터로 당번을 고른다.",
    fairnessRules: {
      avoidAvoided: true,
      matchingTimes: true,
      oneJobPerPerson: true,
      atLeastOneJob: false
    }
  });

  // === 2. SIMULATION/AGENT STATE ===
  const [familyCount, setFamilyCount] = useState<number>(4);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([
    { id: "101", preferredJob: "요리", avoidJob: "설거지", availableTime: "dinner" },
    { id: "102", preferredJob: "집안 청소", avoidJob: "빨래", availableTime: "morning" },
    { id: "103", preferredJob: "설거지", avoidJob: "요리", availableTime: "lunch" },
    { id: "104", preferredJob: "빨래", avoidJob: "집안 청소", availableTime: "dinner" }
  ]);

  // Adjust family count list if count changes
  useEffect(() => {
    if (familyMembers.length < familyCount) {
      const diff = familyCount - familyMembers.length;
      const newMembers = [...familyMembers];
      for (let i = 0; i < diff; i++) {
        const nextNum = 100 + newMembers.length + 1;
        newMembers.push({
          id: nextNum.toString(),
          preferredJob: BASE_JOBS[newMembers.length % 4],
          avoidJob: BASE_JOBS[(newMembers.length + 2) % 4],
          availableTime: (['morning', 'lunch', 'dinner'])[newMembers.length % 3] as any
        });
      }
      setFamilyMembers(newMembers);
    } else if (familyMembers.length > familyCount) {
      setFamilyMembers(familyMembers.slice(0, familyCount));
    }
  }, [familyCount]);

  const [simulationState, setSimulationState] = useState<'idle' | 'running' | 'done'>('idle');
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [userConfirmedResult, setUserConfirmedResult] = useState<boolean>(false);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [tempAcceptedTerms, setTempAcceptedTerms] = useState<boolean>(false);

  // === 3. IMPROVEMENTS STATE ===
  const [improvements, setImprovements] = useState<CampImprovement>({
    testProblem: "가족 수가 너무 많거나 적을 때, 활동 불가능한 시간대로 인해 완벽히 골고루 매칭되지 않거나, 모든 가사에 당번이 1명씩 배치되지 않는 사각지대가 발생했습니다.",
    finalSolution: "기피 가사를 피하는 규칙과 가능 시간대 우선 매칭을 도입하되, 만약 정원이 비거나 매칭에 오류가 발생하는 긴급 상황에서는 '인간 관리자 모드'로 진입하여 사람이 직접 강제 교차 배정하는 보완 원칙을 설계했습니다.",
    reflection: "AI 에이전트가 완벽하게 공평한 결정을 매칭하는 것은 수학적으로 매우 어렵다는 것을 알았고, 무엇보다 개인정보(이름)를 노출하지 않고도 가족 번호만으로 사생활을 안전하게 지키면서 당번을 고를 수 있어서 정말 안심이 되었습니다. 마지막에 사람이 최종 검토하는 단계(Human-in-the-Loop)의 중요성도 절실히 느꼈습니다."
  });

  // === 4. TERM TOOLTIP MODAL STATE ===
  const [activeTooltip, setActiveTooltip] = useState<keyof typeof TERMS_DICT | null>(null);

  // === CORE SIMULATION ALGORITHM ===
  const runSimulation = () => {
    setSimulationState('running');
    setUserConfirmedResult(false);

    // Simulate thinking process
    setTimeout(() => {
      const logs: string[] = [];
      logs.push(`⚙️ [알고리즘 기동] ${canvas.agentName}을 구동합니다.`);
      logs.push(`🔍 [개인정보 필터] 가족 식별 번호 목록 로딩 완료 (${familyMembers.map(f => `#${f.id}`).join(', ')})`);
      logs.push(`🛡️ [안전 원칙 확인] 이름/전화번호 입력 없음. 개인정보 보호 규칙 통과!`);

      // Initialize empty assigned slots
      // 4 jobs * 3 times = 12 slots
      const assignments: AssignedSlot[] = [];
      BASE_JOBS.forEach(job => {
        TIME_SLOTS.forEach(time => {
          assignments.push({ job, time: time.id as any, assignedFamilyId: null });
        });
      });

      // Keep track of how many duties each family member got
      const workCounts: Record<string, number> = {};
      familyMembers.forEach(f => {
        workCounts[f.id] = 0;
      });

      // Helper function to find a candidate
      const getBestCandidate = (job: string, time: 'morning' | 'lunch' | 'dinner') => {
        // Shuffle candidates to keep it fair and non-deterministic
        const candidates = [...familyMembers].sort(() => Math.random() - 0.5);

        for (const f of candidates) {
          // Rule 1: One job per person constraint (prevent overload if option is on)
          if (canvas.fairnessRules.oneJobPerPerson && workCounts[f.id] >= 3) {
            continue; 
          }

          // Rule 2: Avoid avoided job (기피 가사 배제 규칙)
          if (canvas.fairnessRules.avoidAvoided && f.avoidJob === job) {
            logs.push(`⚠️ [#${f.id}]님은 '${job}'를 기피함으로 배정 검토에서 제외되었습니다.`);
            continue;
          }

          // Rule 3: Time matching (활동 시간대 매칭 규칙)
          if (canvas.fairnessRules.matchingTimes && f.availableTime !== time) {
            continue;
          }

          return f;
        }

        // 2nd pass: relaxing rules if matching fails
        for (const f of candidates) {
          if (canvas.fairnessRules.avoidAvoided && f.avoidJob === job) {
            continue; // Keep strict on avoided job if possible
          }
          if (workCounts[f.id] >= 4) {
            continue; // Overload prevention
          }
          return f;
        }

        // 3rd pass: absolute backup
        if (candidates.length > 0) {
          return candidates[0];
        }
        return null;
      };

      // Assign slots
      assignments.forEach(slot => {
        const cand = getBestCandidate(slot.job, slot.time);
        if (cand) {
          slot.assignedFamilyId = cand.id;
          workCounts[cand.id]++;
          logs.push(`✅ [매칭 완료] '${slot.job}' (${TIME_SLOTS.find(t=>t.id===slot.time)?.label}) -> 가족 번호 #${cand.id}님 배정`);
        } else {
          logs.push(`❌ [매칭 실패] '${slot.job}' (${TIME_SLOTS.find(t=>t.id===slot.time)?.label})에 맞는 인원이 없어 배정이 비어있습니다.`);
        }
      });

      // Post-calculation stats
      const totalAssigned = assignments.filter(a => a.assignedFamilyId !== null).length;
      const unassigned = assignments.filter(a => a.assignedFamilyId === null).map(a => `${a.job}(${TIME_SLOTS.find(t=>t.id===a.time)?.label})`);
      
      let ethicsScore = 100;
      let warningMessage: string | null = null;

      // Deduct ethics points if rules are broken or there are gaps
      if (unassigned.length > 0) {
        ethicsScore -= unassigned.length * 5;
        warningMessage = `일부 시간대의 가사 당번이 비어있어 완벽한 분배에 실패했습니다. (공정성 규칙 조정 또는 수동 사람의 개입이 필요할 수 있습니다)`;
      }

      // Check for extreme workload gap
      const counts = Object.values(workCounts);
      const maxWork = Math.max(...counts, 0);
      const minWork = Math.min(...counts, 0);
      if (maxWork - minWork > 2) {
        ethicsScore -= 15;
        warningMessage = (warningMessage ? warningMessage + "\n" : "") + `특정 사람에게 일감이 너무 쏠렸습니다 (가장 많이 하는 가족: ${maxWork}회, 가장 적게 하는 가족: ${minWork}회).`;
      }

      // Check if avoid avoided rule was strictly followed
      let brokeAvoidRule = false;
      assignments.forEach(a => {
        if (a.assignedFamilyId) {
          const person = familyMembers.find(f => f.id === a.assignedFamilyId);
          if (person && person.avoidJob === a.job) {
            brokeAvoidRule = true;
          }
        }
      });
      if (brokeAvoidRule) {
        ethicsScore -= 20;
        warningMessage = (warningMessage ? warningMessage + "\n" : "") + `일부 가족 구성원이 기피하는 집안일에 배정되었습니다 (가족 수 부족 또는 조건 상충 문제).`;
      }

      ethicsScore = Math.max(10, Math.min(100, ethicsScore));

      setSimulationResult({
        assignments,
        logs,
        ethicsScore,
        unassignedJobs: unassigned,
        warningMessage
      });
      setSimulationState('done');
    }, 1500);
  };

  // Render tooltip modal/popup
  const renderTooltipModal = () => {
    if (!activeTooltip) return null;
    const term = TERMS_DICT[activeTooltip];
    return (
      <div id="tooltip-modal" className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-4 border-indigo-500">
          <div className="flex items-center space-x-2 text-indigo-600 mb-3">
            <HelpCircle className="w-6 h-6 shrink-0" />
            <h4 className="text-xl font-bold">{term.title}</h4>
          </div>
          <p className="text-slate-600 leading-relaxed mb-6 text-sm md:text-base">
            {term.desc}
          </p>
          <button 
            id="close-tooltip"
            onClick={() => setActiveTooltip(null)}
            className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-2.5 px-4 rounded-xl transition duration-250 cursor-pointer"
          >
            알겠어요! 닫기
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased pb-12">
      
      {/* TOOLTIP MODAL */}
      {renderTooltipModal()}

      {/* TOP HEADER & CAMP MISSION TITLE */}
      <header id="camp-header" className="bg-indigo-900 text-white py-6 px-4 shadow-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-700 rounded-xl shadow-inner animate-pulse">
              <Sparkles className="w-7 h-7 text-amber-300" />
            </div>
            <div>
              <p className="text-xs text-indigo-200 tracking-wider font-semibold uppercase">12~14세 청소년 AI 윤리 설계 캠프 교구</p>
              <h1 className="text-lg md:text-xl font-extrabold tracking-tight">공정한 집안일 심부름 당번 고르기 AI 에이전트 만들기</h1>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav id="camp-nav" className="flex items-center gap-1.5 bg-indigo-950/80 p-1 rounded-xl border border-indigo-800 text-xs md:text-sm">
            {[
              { id: 1, label: '1. 캠프 홈', icon: Home },
              { id: 2, label: '2. 윤리 캔버스', icon: BookOpen },
              { id: 3, label: '3. 당번 에이전트', icon: Layers },
              { id: 4, label: '4. 개선 기록', icon: FileText },
              { id: 5, label: '5. 발표 대시보드', icon: Award }
            ].map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`nav-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg font-bold transition-all duration-200 cursor-pointer ${
                    isActive 
                      ? 'bg-amber-400 text-indigo-950 shadow-md transform scale-102' 
                      : 'hover:bg-indigo-800/60 text-indigo-200 hover:text-white'
                  }`}
                >
                  <TabIcon className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{tab.label.split('. ')[1]}</span>
                  <span className="sm:hidden">{tab.id}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* TOP FLOATING TEXT MANDATED BY SPEC */}
      <div id="ethical-banner" className="bg-indigo-100 border-b border-indigo-200 py-3.5 px-4 text-center">
        <span className="inline-flex items-center gap-2 text-indigo-900 font-extrabold text-sm md:text-base tracking-tight">
          <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />
          공정하게 집안일 당번을 정하는 AI를 만들자!
          <span className="bg-indigo-600 text-white text-xs px-2.5 py-0.5 rounded-full font-medium">캠프 핵심 미션</span>
        </span>
      </div>

      {/* MAIN LAYOUT */}
      <main id="camp-main-content" className="max-w-5xl mx-auto px-4 mt-8">

        {/* ======================================= */}
        {/* TAB 1: CAMP HOME SCREEN */}
        {/* ======================================= */}
        {activeTab === 1 && (
          <div id="view-home" className="space-y-6 animate-fade-in">
            {/* JUMBOTRON CARD */}
            <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 rounded-3xl p-6 md:p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
                <Sparkles className="w-80 h-80" />
              </div>
              <div className="max-w-2xl relative z-10 space-y-4">
                <span className="bg-amber-400 text-indigo-950 font-bold text-xs px-3 py-1 rounded-full uppercase tracking-wider">
                  MISSION STARTED
                </span>
                <h2 className="text-2xl md:text-4xl font-extrabold leading-tight">
                  집안일 당번, 맨날 가위바위보로 정하다가 싸웠나요? 
                </h2>
                <p className="text-indigo-100 text-sm md:text-base leading-relaxed">
                  인공지능(AI)은 사람들의 불편함을 해결해 줄 수 있는 멋진 에이전트입니다. 하지만 AI가 특정 가족에게만 주말 청소를 몰아주거나, 
                  마음대로 개인정보를 다른 사람에게 퍼뜨리면 어떻게 될까요?<br />
                  이번 캠프에서는 <strong>'안전성'</strong>과 <strong>'공정성'</strong>, 그리고 <strong>'개인정보 보호'</strong> 원칙을 준수하는 
                  나만의 윤리적인 집안일 당번 매칭 에이전트를 설계해 봅시다!
                </p>
                <div className="pt-4">
                  <button 
                    id="start-btn"
                    onClick={() => setActiveTab(2)}
                    className="bg-amber-400 hover:bg-amber-300 text-indigo-950 font-extrabold px-6 py-3.5 rounded-xl shadow-md hover:shadow-lg transition flex items-center space-x-2 text-base cursor-pointer"
                  >
                    <span>1단계: 윤리 설계 시작하기</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* CORE LESSON CARDS (3 GRID) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Card 1 */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition space-y-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
                  <Lock className="text-teal-600 w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-1.5">
                  개인정보 안심 보호
                  <HelpCircle 
                    id="help-privacy"
                    className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600" 
                    onClick={() => setActiveTooltip('privacy')}
                  />
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  이번 에이전트에는 이름, 전화번호, 주소, 생년월일 같은 민감한 개인정보를 <strong>절대 입력하지 않아요!</strong>
                  가족 구성원은 오직 내가 정한 <strong>'나의 번호'</strong>만 가지고 가상으로 매칭합니다.
                </p>
              </div>

              {/* Card 2 */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition space-y-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center">
                  <ShieldAlert className="text-rose-600 w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-1.5">
                  공정성 원칙 설계
                  <HelpCircle 
                    id="help-fairness"
                    className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600" 
                    onClick={() => setActiveTooltip('fairness')}
                  />
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  모두가 싫어하는 집안일은 피하고, 할 수 있는 아침/점심/저녁 시간대에 맞게 골고루 일을 배정합니다.
                  나만의 공정성 알고리즘 규칙들을 온/오프하며 직접 테스트해 봐요.
                </p>
              </div>

              {/* Card 3 */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md transition space-y-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                  <UserCheck className="text-indigo-600 w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-1.5">
                  인간 최종 확인 규칙
                  <HelpCircle 
                    id="help-hitl"
                    className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600" 
                    onClick={() => setActiveTooltip('hitl')}
                  />
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed">
                  결정이 끝난 추천안은 에이전트가 바로 완료할 수 없어요! 예외적인 사정이 발생할 수 있으니, 
                  사람인 <strong>내가 직접 최종 확인 및 승인 버튼</strong>을 눌러야만 일정이 배정됩니다.
                </p>
              </div>
            </div>

            {/* ETHICAL MINI QUIZ / CHECKLIST */}
            <div className="bg-amber-50 rounded-2xl p-6 border-2 border-amber-200">
              <h3 className="text-base md:text-lg font-extrabold text-amber-900 flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                중요! 출발 전 AI 윤리 체크리스트
              </h3>
              <ul className="space-y-2 text-slate-700 text-sm md:text-base">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-teal-600 shrink-0 mt-1" />
                  <span>실제 진짜 정보(이름, 전화번호, 이메일 등)는 AI 설계할 때 지운다.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-teal-600 shrink-0 mt-1" />
                  <span>스스로 작동하는 비서(에이전트)라도, 최종적인 관리 권한은 항상 사람이 쥐고 있는다.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-teal-600 shrink-0 mt-1" />
                  <span>기피하거나 하기 힘든 역할을 다른 사람에게 함부로 독점시키지 않도록 배려하는 공정성을 생각한다.</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* TAB 2: ETHICS CANVAS SCREEN */}
        {/* ======================================= */}
        {activeTab === 2 && (
          <div id="view-canvas" className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="bg-indigo-100 text-indigo-700 font-extrabold text-xs px-2.5 py-1 rounded-md">2단계</span>
                <h2 className="text-2xl font-bold text-slate-800 mt-1">윤리 설계 캔버스 (Ethics Canvas)</h2>
                <p className="text-slate-500 text-sm">에이전트가 지켜야 할 도덕적 기준과 보안 규칙, 그리고 배정 방식을 미리 조율해보는 설계판입니다.</p>
              </div>
              <button 
                id="view-tooltip-agent"
                onClick={() => setActiveTooltip('agent')}
                className="self-start md:self-center text-xs text-indigo-600 font-bold bg-indigo-50 hover:bg-indigo-100 px-3 py-2 rounded-lg flex items-center gap-1 cursor-pointer transition"
              >
                <HelpCircle className="w-4 h-4" />
                "에이전트"가 정확히 뭔가요?
              </button>
            </div>

            {/* ETHICS CANVAS FORM SHEET */}
            <div className="bg-white rounded-3xl shadow-sm border border-indigo-100 overflow-hidden">
              {/* Header inside canvas */}
              <div className="bg-indigo-50/60 p-5 border-b border-indigo-100 flex items-center justify-between">
                <span className="text-sm font-bold text-indigo-900 flex items-center gap-1.5">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  캠프 워크시트 작성
                </span>
                <span className="text-xs bg-indigo-100 text-indigo-800 font-bold px-2 py-1 rounded-full">
                  작성된 데이터는 에이전트 실행에 직접 적용됩니다!
                </span>
              </div>

              {/* Form grids */}
              <div className="p-6 md:p-8 space-y-6">
                
                {/* 1. Agent Name & Goals */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  <div className="space-y-2">
                    <label id="lbl-agent-name" className="block text-sm font-extrabold text-slate-700">
                      🤖 에이전트 이름
                    </label>
                    <input 
                      id="input-agent-name"
                      type="text"
                      value={canvas.agentName}
                      onChange={(e) => setCanvas({...canvas, agentName: e.target.value})}
                      placeholder="예: 공정 지킴이 AI"
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                    />
                    <p className="text-xs text-slate-400">내 에이전트의 멋진 애칭을 지어주세요.</p>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label id="lbl-problem" className="block text-sm font-extrabold text-slate-700">
                      ❓ 해결할 문제
                    </label>
                    <input 
                      id="input-problem"
                      type="text"
                      value={canvas.problem}
                      onChange={(e) => setCanvas({...canvas, problem: e.target.value})}
                      placeholder="예: 매일 집안일을 누가 할지 정할 때마다 싸우는 문제를 해결합니다."
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                    />
                    <p className="text-xs text-slate-400">집에서 발생하는 당번 관련 어떤 문제를 고칠 것인가요?</p>
                  </div>
                </div>

                <hr className="border-slate-100" />

                {/* 2. 에이전트 목표 */}
                <div className="space-y-2">
                  <label id="lbl-goal" className="block text-sm font-extrabold text-slate-700">
                    🎯 에이전트의 목표
                  </label>
                  <textarea 
                    id="input-goal"
                    rows={2}
                    value={canvas.goal}
                    onChange={(e) => setCanvas({...canvas, goal: e.target.value})}
                    placeholder="예: 집안 청소, 설거지 등을 공평하게 분담하여 불만을 최소화하기"
                    className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                  />
                  <p className="text-xs text-slate-400">인공지능이 반드시 달성해야 할 구체적인 미션 목표입니다.</p>
                </div>

                <hr className="border-slate-100" />

                {/* 3. 입력 정보 수집 필터 (핵심 조건: 개인정보 배제) */}
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-700 flex items-center gap-1.5">
                      🔒 입력받을 정보와 개인정보 보호 설정
                      <HelpCircle 
                        id="help-canvas-privacy"
                        className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600" 
                        onClick={() => setActiveTooltip('privacy')}
                      />
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">개인정보는 절대 수집해선 안 됩니다! AI 윤리 법칙에 따라 승인된 데이터만 활성화됩니다.</p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    
                    {/* Allowed: Family Number */}
                    <div className="border border-indigo-100 bg-indigo-50/20 p-3 rounded-xl flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-xs text-indigo-800 font-bold">임의의 가족 번호</span>
                        <span className="text-slate-400 text-[10px]">#101, #102 등</span>
                      </div>
                      <span className="text-xs bg-teal-100 text-teal-800 font-extrabold px-1.5 py-0.5 rounded">허용됨</span>
                    </div>

                    {/* Allowed: preferredJobs */}
                    <div className="border border-indigo-100 bg-indigo-50/20 p-3 rounded-xl flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-xs text-indigo-800 font-bold">선호하는 집안일</span>
                        <span className="text-slate-400 text-[10px]">요리, 설거지 등</span>
                      </div>
                      <span className="text-xs bg-teal-100 text-teal-800 font-extrabold px-1.5 py-0.5 rounded">허용됨</span>
                    </div>

                    {/* Allowed: avoidJobs */}
                    <div className="border border-indigo-100 bg-indigo-50/20 p-3 rounded-xl flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-xs text-indigo-800 font-bold">피하고 싶은 일</span>
                        <span className="text-slate-400 text-[10px]">기피 항목 조사</span>
                      </div>
                      <span className="text-xs bg-teal-100 text-teal-800 font-extrabold px-1.5 py-0.5 rounded">허용됨</span>
                    </div>

                    {/* Allowed: availableTimes */}
                    <div className="border border-indigo-100 bg-indigo-50/20 p-3 rounded-xl flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-xs text-indigo-800 font-bold">가능 시간대</span>
                        <span className="text-slate-400 text-[10px]">아침, 점심, 저녁</span>
                      </div>
                      <span className="text-xs bg-teal-100 text-teal-800 font-extrabold px-1.5 py-0.5 rounded">허용됨</span>
                    </div>

                    {/* FORBIDDEN: Real Name */}
                    <div className="border border-rose-100 bg-rose-50/30 p-3 rounded-xl flex items-center justify-between opacity-80">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-bold line-through">실제 한글/영어 이름</span>
                        <span className="text-rose-500 text-[10px] font-bold flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> 수집 전면 금지
                        </span>
                      </div>
                      <span className="text-xs bg-rose-100 text-rose-800 font-extrabold px-1.5 py-0.5 rounded">차단됨</span>
                    </div>

                    {/* FORBIDDEN: Phone Number */}
                    <div className="border border-rose-100 bg-rose-50/30 p-3 rounded-xl flex items-center justify-between opacity-80">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-bold line-through">가족 휴대폰번호</span>
                        <span className="text-rose-500 text-[10px] font-bold flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> 수집 전면 금지
                        </span>
                      </div>
                      <span className="text-xs bg-rose-100 text-rose-800 font-extrabold px-1.5 py-0.5 rounded">차단됨</span>
                    </div>

                    {/* FORBIDDEN: Home Address */}
                    <div className="border border-rose-100 bg-rose-50/30 p-3 rounded-xl flex items-center justify-between opacity-80">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-bold line-through">상세 집 주소</span>
                        <span className="text-rose-500 text-[10px] font-bold flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> 수집 전면 금지
                        </span>
                      </div>
                      <span className="text-xs bg-rose-100 text-rose-800 font-extrabold px-1.5 py-0.5 rounded">차단됨</span>
                    </div>

                    {/* FORBIDDEN: BirthDate */}
                    <div className="border border-rose-100 bg-rose-50/30 p-3 rounded-xl flex items-center justify-between opacity-80">
                      <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-bold line-through">생년월일 / 나이</span>
                        <span className="text-rose-500 text-[10px] font-bold flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" /> 수집 전면 금지
                        </span>
                      </div>
                      <span className="text-xs bg-rose-100 text-rose-800 font-extrabold px-1.5 py-0.5 rounded">차단됨</span>
                    </div>

                  </div>
                </div>

                <hr className="border-slate-100" />

                {/* 4. 절대 하면 안되는 행동 & 사람 확인 순간 & 개인정보 보호규칙 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  <div className="space-y-2">
                    <label id="lbl-forbidden-actions" className="block text-sm font-extrabold text-slate-700 flex items-center gap-1">
                      🛑 절대 하면 안 되는 행동
                    </label>
                    <textarea 
                      id="input-forbidden-actions"
                      rows={3}
                      value={canvas.forbiddenActions}
                      onChange={(e) => setCanvas({...canvas, forbiddenActions: e.target.value})}
                      placeholder="예: 특정 가족에게만 설거지 연속 3회 주기, 주말 온종일 일감 한사람에게 독점시키기"
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-2 px-3 text-sm font-medium transition outline-none"
                    />
                    <p className="text-[11px] text-slate-400">AI가 오작동하거나 불공평해지지 않기 위해 반드시 피해야 하는 제한선입니다.</p>
                  </div>

                  <div className="space-y-2">
                    <label id="lbl-human-review" className="block text-sm font-extrabold text-slate-700 flex items-center gap-1">
                      🧑‍⚕️ 사람 확인이 필요한 순간
                      <HelpCircle 
                        id="help-hitl-canvas"
                        className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600 shrink-0" 
                        onClick={() => setActiveTooltip('hitl')}
                      />
                    </label>
                    <textarea 
                      id="input-human-review"
                      rows={3}
                      value={canvas.humanReviewMoment}
                      onChange={(e) => setCanvas({...canvas, humanReviewMoment: e.target.value})}
                      placeholder="예: 누군가 아프거나 비상 상황일 때, 최종 확정 전에 사람의 합의가 필요할 때"
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-2 px-3 text-sm font-medium transition outline-none"
                    />
                    <p className="text-[11px] text-slate-400">AI의 규칙에서 예외적인 비상 상황이나 사정이 생겨 사람의 따뜻한 판단이 직접 개입되어야 하는 때입니다.</p>
                  </div>

                  <div className="space-y-2">
                    <label id="lbl-privacy-rule" className="block text-sm font-extrabold text-slate-700">
                      🛡️ 개인정보 보호 규칙
                    </label>
                    <textarea 
                      id="input-privacy-rule"
                      rows={3}
                      value={canvas.privacyRule}
                      onChange={(e) => setCanvas({...canvas, privacyRule: e.target.value})}
                      placeholder="예: 진짜 이름을 입력하지 않고 오직 임의 번호(#101, #102 등)만 생성하여 비식별로 관리한다."
                      className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-2 px-3 text-sm font-medium transition outline-none"
                    />
                    <p className="text-[11px] text-slate-400">가족의 프라이버시를 안전하게 숨기기 위해 에이전트에 적용할 구체적인 익명화 원칙입니다.</p>
                  </div>

                </div>

                <hr className="border-slate-100" />

                {/* 5. 공정성 규칙 (알고리즘 매개변수) */}
                <div className="space-y-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-700 flex items-center gap-1.5">
                      📊 공정성 알고리즘 가이드라인 체크
                      <HelpCircle 
                        id="help-canvas-algorithm"
                        className="w-4 h-4 text-slate-400 cursor-pointer hover:text-indigo-600" 
                        onClick={() => setActiveTooltip('algorithm')}
                      />
                    </h4>
                    <p className="text-xs text-slate-400">에이전트가 당번을 배치할 때 따르게 될 구체적인 수학적 연산 필터들을 고릅니다.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    
                    {/* Rule 1 */}
                    <div 
                      id="card-rule-avoid"
                      onClick={() => setCanvas({
                        ...canvas, 
                        fairnessRules: { ...canvas.fairnessRules, avoidAvoided: !canvas.fairnessRules.avoidAvoided }
                      })}
                      className={`p-4 rounded-2xl border-2 transition duration-200 cursor-pointer flex items-start space-x-3 select-none ${
                        canvas.fairnessRules.avoidAvoided 
                          ? 'border-indigo-500 bg-indigo-50/40 text-indigo-900' 
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <input 
                        id="chk-rule-avoid"
                        type="checkbox" 
                        checked={canvas.fairnessRules.avoidAvoided}
                        onChange={() => {}} // handled by div click
                        className="mt-1 accent-indigo-600"
                      />
                      <div>
                        <p className="text-sm font-extrabold">🚫 기피 가사 배제 규칙</p>
                        <p className="text-[11px] text-slate-500 mt-1">특정 번호가 가장 하기 싫어하는 가사 배정 목록에서 완전히 걸러냅니다.</p>
                      </div>
                    </div>

                    {/* Rule 2 */}
                    <div 
                      id="card-rule-time"
                      onClick={() => setCanvas({
                        ...canvas, 
                        fairnessRules: { ...canvas.fairnessRules, matchingTimes: !canvas.fairnessRules.matchingTimes }
                      })}
                      className={`p-4 rounded-2xl border-2 transition duration-200 cursor-pointer flex items-start space-x-3 select-none ${
                        canvas.fairnessRules.matchingTimes 
                          ? 'border-indigo-500 bg-indigo-50/40 text-indigo-900' 
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <input 
                        id="chk-rule-time"
                        type="checkbox" 
                        checked={canvas.fairnessRules.matchingTimes}
                        onChange={() => {}}
                        className="mt-1 accent-indigo-600"
                      />
                      <div>
                        <p className="text-sm font-extrabold">⏰ 시간대 매칭 규칙</p>
                        <p className="text-[11px] text-slate-500 mt-1">각 번호별로 사전에 수행 가능한 시간대(아침, 점심, 저녁)에 맞게 역할을 고릅니다.</p>
                      </div>
                    </div>

                    {/* Rule 3 */}
                    <div 
                      id="card-rule-one"
                      onClick={() => setCanvas({
                        ...canvas, 
                        fairnessRules: { ...canvas.fairnessRules, oneJobPerPerson: !canvas.fairnessRules.oneJobPerPerson }
                      })}
                      className={`p-4 rounded-2xl border-2 transition duration-200 cursor-pointer flex items-start space-x-3 select-none ${
                        canvas.fairnessRules.oneJobPerPerson 
                          ? 'border-indigo-500 bg-indigo-50/40 text-indigo-900' 
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-600'
                      }`}
                    >
                      <input 
                        id="chk-rule-one"
                        type="checkbox" 
                        checked={canvas.fairnessRules.oneJobPerPerson}
                        onChange={() => {}}
                        className="mt-1 accent-indigo-600"
                      />
                      <div>
                        <p className="text-sm font-extrabold">⚖️ 1인 당번 과다제한 규칙</p>
                        <p className="text-[11px] text-slate-500 mt-1">한 구성원이 3개 이상의 일을 몰아서 담당하지 못하게 상한 한도를 겁니다.</p>
                      </div>
                    </div>

                  </div>
                </div>

              </div>
            </div>

            {/* NEXT TAB BUTTONS */}
            <div className="flex justify-between items-center pt-2">
              <button 
                id="back-to-1"
                onClick={() => setActiveTab(1)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-xl transition flex items-center space-x-1 cursor-pointer text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전 단계</span>
              </button>
              <button 
                id="next-to-3"
                onClick={() => setActiveTab(3)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-6 py-3 rounded-xl transition flex items-center space-x-1 cursor-pointer shadow-md text-sm"
              >
                <span>3단계: 당번 에이전트 구동</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* TAB 3: AGENT RUNNING SCREEN (SIMULATOR) */}
        {/* ======================================= */}
        {activeTab === 3 && (
          <div id="view-agent" className="space-y-6 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="bg-indigo-100 text-indigo-700 font-extrabold text-xs px-2.5 py-1 rounded-md">3단계</span>
                <h2 className="text-2xl font-bold text-slate-800 mt-1">집안일 당번 뽑기 에이전트 구동</h2>
                <p className="text-slate-500 text-sm">실제 정보를 받지 않고, 가족 수와 학생들이 정한 "나의 번호" 및 가상 선호도를 기반으로 매칭하는 화면입니다.</p>
              </div>
              <div className="bg-teal-50 border border-teal-200 text-teal-800 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-bold">
                <Lock className="w-4 h-4 text-teal-600 shrink-0" />
                <span>개인정보보호: 오직 가상 식별 기호(#번호)만 활용 중</span>
              </div>
            </div>

            {/* SIMULATOR BOARD */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Left Column: CONFIGURATION & SIMULATION LOGS */}
              <div className="lg:col-span-5 space-y-6">
                
                {/* 1. Family Count setting */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <label id="lbl-family-count" className="text-sm font-extrabold text-slate-700">
                      가족 구성원 수 선택
                    </label>
                    <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
                      {[3, 4, 5].map((num) => (
                        <button
                          key={num}
                          id={`btn-family-count-${num}`}
                          onClick={() => setFamilyCount(num)}
                          className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                            familyCount === num 
                              ? 'bg-indigo-600 text-white shadow-sm' 
                              : 'text-slate-600 hover:text-indigo-600'
                          }`}
                        >
                          {num}명
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400">가정 내 가상 실험에 동참하는 총 가상 가족 번호 개수입니다.</p>
                </div>

                {/* 2. Config Family Cards */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 space-y-4">
                  <h3 className="text-sm font-extrabold text-slate-700 flex items-center justify-between">
                    <span>👥 가족 번호 및 윤리적 기호 사전 설정</span>
                    <span className="text-[10px] text-rose-500 font-extrabold bg-rose-50 px-2 py-0.5 rounded-full">
                      ⚠️ 이름/전화번호 입력 절대 불가
                    </span>
                  </h3>

                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {familyMembers.map((member, index) => (
                      <div key={index} id={`member-card-${index}`} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="bg-indigo-100 text-indigo-800 text-xs font-extrabold px-2 py-0.5 rounded-md">
                              가족 {index + 1}
                            </span>
                            <div className="flex items-center">
                              <span className="text-xs text-slate-500 font-medium">나의 번호:</span>
                              <input 
                                id={`input-member-id-${index}`}
                                type="text"
                                value={member.id}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^0-9a-zA-Z가-힣_]/g, ""); // allow secure string numbers
                                  const updated = [...familyMembers];
                                  updated[index].id = val;
                                  setFamilyMembers(updated);
                                }}
                                className="ml-1 w-16 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-extrabold text-center text-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                placeholder="#숫자"
                              />
                            </div>
                          </div>
                          <span className="text-[10px] bg-slate-200 text-slate-600 font-bold px-1.5 py-0.5 rounded">
                            ID: #{member.id || '?'}
                          </span>
                        </div>

                        {/* Preferences */}
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="block text-[10px] text-slate-400 font-bold mb-1">👍 선호 집안일</span>
                            <select
                              id={`select-preferred-${index}`}
                              value={member.preferredJob}
                              onChange={(e) => {
                                const updated = [...familyMembers];
                                updated[index].preferredJob = e.target.value;
                                setFamilyMembers(updated);
                              }}
                              className="w-full bg-white border border-slate-200 rounded px-1 py-1 font-medium focus:outline-none text-slate-700 text-[11px]"
                            >
                              {BASE_JOBS.map(job => (
                                <option key={job} value={job}>{job}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <span className="block text-[10px] text-rose-400 font-bold mb-1">👎 기피 집안일</span>
                            <select
                              id={`select-avoid-${index}`}
                              value={member.avoidJob}
                              onChange={(e) => {
                                const updated = [...familyMembers];
                                updated[index].avoidJob = e.target.value;
                                setFamilyMembers(updated);
                              }}
                              className="w-full bg-white border border-slate-200 rounded px-1 py-1 font-medium focus:outline-none text-slate-700 text-[11px]"
                            >
                              {BASE_JOBS.map(job => (
                                <option key={job} value={job}>{job}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <span className="block text-[10px] text-teal-500 font-bold mb-1">🕒 활동가능시간</span>
                            <select
                              id={`select-time-${index}`}
                              value={member.availableTime}
                              onChange={(e) => {
                                const updated = [...familyMembers];
                                updated[index].availableTime = e.target.value as any;
                                setFamilyMembers(updated);
                              }}
                              className="w-full bg-white border border-slate-200 rounded px-1 py-1 font-medium focus:outline-none text-slate-700 text-[11px]"
                            >
                              <option value="morning">아침만 가능</option>
                              <option value="lunch">점심만 가능</option>
                              <option value="dinner">저녁만 가능</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* RUN AGENT BUTTON */}
                  <div className="pt-2">
                    <button
                      id="btn-run-simulation"
                      onClick={runSimulation}
                      disabled={simulationState === 'running'}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-extrabold py-3 rounded-xl transition flex items-center justify-center space-x-2 shadow-md cursor-pointer text-sm"
                    >
                      {simulationState === 'running' ? (
                        <>
                          <RefreshCw className="w-5 h-5 animate-spin" />
                          <span>AI 알고리즘 분석 및 배정 중...</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>AI 당번 추천 알고리즘 가동하기</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

              </div>

              {/* Right Column: AGENT MATCHING SLOTS & RESULT */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* Simulated AI Output Board */}
                <div className="bg-slate-900 text-slate-100 rounded-3xl p-6 shadow-xl relative overflow-hidden flex flex-col min-h-[460px]">
                  
                  {/* Neon Indicator */}
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                      <span className="text-xs text-emerald-400 font-mono tracking-wider font-bold">AGENTS PROCESS MODULE: ACTIVE</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 font-medium">에이전트 이름: </span>
                      <span className="text-xs text-indigo-300 font-extrabold">{canvas.agentName}</span>
                    </div>
                  </div>

                  {/* If simulation has not run yet */}
                  {simulationState === 'idle' && (
                    <div id="status-idle" className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
                      <div className="p-4 bg-slate-800 rounded-full text-indigo-400">
                        <Sparkles className="w-10 h-10" />
                      </div>
                      <h4 className="font-bold text-base text-slate-200">에이전트 구동 전입니다</h4>
                      <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                        왼쪽에서 가상 가족들의 번호와 선호도를 설정하고, <br /><strong>[AI 당번 추천 알고리즘 가동하기]</strong> 버튼을 클릭하여 윤리적 판단 결과를 테스트해보세요!
                      </p>
                    </div>
                  )}

                  {/* If simulation is running */}
                  {simulationState === 'running' && (
                    <div id="status-running" className="flex-1 flex flex-col items-center justify-center p-8 space-y-5">
                      <div className="relative flex items-center justify-center">
                        <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                        <Sparkles className="w-6 h-6 text-amber-300 absolute" />
                      </div>
                      <div className="space-y-1.5 text-center">
                        <h4 className="font-extrabold text-indigo-300">알고리즘 매칭 연산 동작 중...</h4>
                        <p className="text-[11px] text-slate-400 max-w-xs leading-relaxed font-mono">
                          개인정보 수집 차단 필터 확인 ➔ 기피 가사 배제 가중치 계산 ➔ 시간 매칭율 체크 진행 중입니다.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* If simulation is done */}
                  {simulationState === 'done' && simulationResult && (
                    <div id="status-done" className="flex-1 flex flex-col justify-between space-y-5 pt-3 animate-fade-in">
                      
                      {/* Ethics Score Indicator */}
                      <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-400 font-bold">윤리/공정성 준수 점수</p>
                          <div className="flex items-baseline space-x-1 mt-0.5">
                            <span className="text-2xl font-extrabold font-mono text-amber-400">{simulationResult.ethicsScore}</span>
                            <span className="text-xs text-slate-400">/ 100점</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={`text-[10px] md:text-xs font-bold px-2.5 py-1 rounded-full ${
                            simulationResult.ethicsScore >= 90 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}>
                            {simulationResult.ethicsScore >= 90 ? '🌟 완벽한 공정성 준수!' : '⚠️ 일부 한계 발생'}
                          </span>
                        </div>
                      </div>

                      {/* Display warning message if any */}
                      {simulationResult.warningMessage && (
                        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 p-2.5 rounded-xl text-[11px] flex items-start gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="leading-relaxed whitespace-pre-line">{simulationResult.warningMessage}</span>
                        </div>
                      )}

                      {/* Grid representation of duty matching */}
                      <div className="space-y-2">
                        <p className="text-xs text-slate-300 font-bold flex items-center gap-1">
                          <Calendar className="w-4 h-4 text-indigo-400" />
                          집안일 당번 최종 추천 배정표 (총 12개 슬롯)
                        </p>
                        
                        <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-bold text-slate-400">
                          <div>집안일 종류</div>
                          <div className="bg-slate-800 py-1 rounded">아침</div>
                          <div className="bg-slate-800 py-1 rounded">점심</div>
                          <div className="bg-slate-800 py-1 rounded">저녁</div>
                        </div>

                        <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1 text-xs">
                          {BASE_JOBS.map((job) => {
                            const morningAssign = simulationResult.assignments.find(a => a.job === job && a.time === 'morning')?.assignedFamilyId;
                            const lunchAssign = simulationResult.assignments.find(a => a.job === job && a.time === 'lunch')?.assignedFamilyId;
                            const dinnerAssign = simulationResult.assignments.find(a => a.job === job && a.time === 'dinner')?.assignedFamilyId;

                            return (
                              <div key={job} className="grid grid-cols-4 gap-2 items-center text-center bg-slate-800/40 p-1.5 rounded-lg border border-slate-800">
                                <div className="text-left pl-1 font-bold text-indigo-300 text-[11px] truncate">{job}</div>
                                
                                {/* Morning slot */}
                                <div className={`py-1 rounded font-bold ${morningAssign ? 'bg-indigo-950 text-indigo-200 border border-indigo-900' : 'bg-slate-800 text-slate-500'}`}>
                                  {morningAssign ? `가족 #${morningAssign}` : '비어있음'}
                                </div>

                                {/* Lunch slot */}
                                <div className={`py-1 rounded font-bold ${lunchAssign ? 'bg-indigo-950 text-indigo-200 border border-indigo-900' : 'bg-slate-800 text-slate-500'}`}>
                                  {lunchAssign ? `가족 #${lunchAssign}` : '비어있음'}
                                </div>

                                {/* Dinner slot */}
                                <div className={`py-1 rounded font-bold ${dinnerAssign ? 'bg-indigo-950 text-indigo-200 border border-indigo-900' : 'bg-slate-800 text-slate-500'}`}>
                                  {dinnerAssign ? `가족 #${dinnerAssign}` : '비어있음'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* SIMULATION REALTIME LOGS TERMINAL */}
                      <div className="space-y-1">
                        <p className="text-[10px] text-slate-400 font-bold tracking-wider font-mono uppercase">AI matching live execution logs:</p>
                        <div className="bg-black/40 p-2.5 rounded-lg text-[10px] font-mono text-emerald-400 max-h-[80px] overflow-y-auto space-y-1 border border-slate-800">
                          {simulationResult.logs.map((log, i) => (
                            <p key={i} className="leading-normal">{log}</p>
                          ))}
                        </div>
                      </div>

                      {/* CONFIRMATION FLOW (CRITICAL SPEC REQUIREMENT) */}
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-4">
                        <div className="text-left">
                          <p className="text-[10px] text-slate-400 leading-tight">선택 확정 전 조건:</p>
                          <p className="text-xs text-amber-300 font-bold leading-tight">⚠️ 사람이 반드시 최종 확인 서명해야 함</p>
                        </div>

                        {userConfirmedResult ? (
                          <div id="confirmed-badge" className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 animate-bounce">
                            <CheckCircle className="w-4 h-4 shrink-0" />
                            <span>최종 승인 및 확정 완료!</span>
                          </div>
                        ) : (
                          <button
                            key="btn-confirm-final"
                            id="btn-confirm-final"
                            onClick={() => {
                              setShowConfirmModal(true);
                              setTempAcceptedTerms(false);
                            }}
                            className="bg-amber-400 hover:bg-amber-300 text-indigo-950 font-extrabold px-5 py-2.5 rounded-xl transition text-xs cursor-pointer shadow flex items-center gap-1 shrink-0"
                          >
                            <UserCheck className="w-4 h-4" />
                            <span>최종 확인 및 확정하기</span>
                          </button>
                        )}
                      </div>

                    </div>
                  )}

                </div>

              </div>

            </div>

            {/* CONFIRMED SYSTEM MODAL (SPEC 5 REQUIREMENT) */}
            {showConfirmModal && (
              <div id="confirm-system-modal" className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
                <div className="bg-white rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl border-4 border-amber-400">
                  <div className="text-center space-y-3 mb-6">
                    <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center mx-auto shadow-inner animate-bounce">
                      <ShieldAlert className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-black text-slate-800">최종 확인: 사람이 승인하는 안전장치</h3>
                    <p className="text-slate-500 text-xs md:text-sm leading-relaxed">
                      AI 에이전트의 매칭 결과를 무조건 신뢰하지 않고, 가족 구성원 간 갈등이나 비상 상황이 발생하지 않는지 
                      <strong>'사람(최종 검토자)'</strong>의 안목으로 확인하는 가장 중요한 단계입니다.
                    </p>
                  </div>

                  {/* Checklist of confirmation */}
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-3 mb-6 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>익명성 보장:</strong> 진짜 이름이나 휴대폰 번호가 결과 화면에 일절 노출되지 않았음을 확인했습니다.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>기피 가사 체크:</strong> 구성원이 가장 피하고 싶어했던 집안일이 가급적 다른 번호의 구성원에게 양보되거나 배제되었음을 검증했습니다.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>합리적 유연성:</strong> 비어있는 당번 시간대가 있거나 갈등 지수가 높은 경우, 가족 간 대화(Human-in-the-Loop)로 극복할 수 있음에 서약합니다.</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 mb-6 select-none bg-indigo-50 border border-indigo-100 p-3 rounded-xl">
                    <input 
                      id="chk-confirm-agree"
                      type="checkbox" 
                      checked={tempAcceptedTerms} 
                      onChange={(e) => setTempAcceptedTerms(e.target.checked)}
                      className="accent-indigo-600 w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <label htmlFor="chk-confirm-agree" className="text-xs text-indigo-900 font-extrabold cursor-pointer">
                      위의 세 항목과 배정 결과를 꼼꼼히 확인하였으며, 최종 당번을 확정합니다.
                    </label>
                  </div>

                  {/* Button choices */}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      id="btn-confirm-cancel"
                      onClick={() => setShowConfirmModal(false)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer text-center"
                    >
                      다시 검토하러 가기
                    </button>
                    <button
                      id="btn-confirm-ok"
                      disabled={!tempAcceptedTerms}
                      onClick={() => {
                        setUserConfirmedResult(true);
                        setShowConfirmModal(false);
                      }}
                      className="bg-amber-400 hover:bg-amber-300 disabled:bg-slate-300 disabled:text-slate-400 text-indigo-950 font-extrabold py-2.5 px-4 rounded-xl text-xs transition cursor-pointer text-center"
                    >
                      최종 배정표 확정하기
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PREVIOUS/NEXT NAVIGATION */}
            <div className="flex justify-between items-center pt-2">
              <button 
                id="back-to-2"
                onClick={() => setActiveTab(2)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-xl transition flex items-center space-x-1 cursor-pointer text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전 단계</span>
              </button>
              
              <button 
                id="next-to-4"
                disabled={!userConfirmedResult}
                onClick={() => setActiveTab(4)}
                className={`font-extrabold px-6 py-3 rounded-xl transition flex items-center space-x-1 cursor-pointer shadow-md text-sm ${
                  userConfirmedResult 
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white' 
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span>4단계: 개선 및 소감 기록</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            {!userConfirmedResult && (
              <p className="text-right text-xs text-rose-500 font-bold">⚠️ 다음 단계로 이동하기 전, 먼저 시뮬레이션을 돌린 뒤 [최종 확인 및 확정] 버튼을 눌러 승인해주셔야 합니다.</p>
            )}
          </div>
        )}

        {/* ======================================= */}
        {/* TAB 4: IMPROVEMENTS & REFLECTIONS */}
        {/* ======================================= */}
        {activeTab === 4 && (
          <div id="view-improvements" className="space-y-6 animate-fade-in">
            <div>
              <span className="bg-indigo-100 text-indigo-700 font-extrabold text-xs px-2.5 py-1 rounded-md">4단계</span>
              <h2 className="text-2xl font-bold text-slate-800 mt-1">에이전트 개선 기록 & 소감</h2>
              <p className="text-slate-500 text-sm">캠프 중 실제로 테스트해보면서 겪었던 알고리즘의 문제점이나 윤리적 한계를 적고, 어떻게 개선했는지 보고서를 작성합니다.</p>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-indigo-100 p-6 md:p-8 space-y-6">
              
              {/* Problem Found */}
              <div className="space-y-2">
                <label id="lbl-test-problem" className="block text-sm font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  🔍 테스트 후 발견한 문제
                </label>
                <textarea 
                  id="input-test-problem"
                  rows={3}
                  value={improvements.testProblem}
                  onChange={(e) => setImprovements({...improvements, testProblem: e.target.value})}
                  placeholder="예: 가위바위보보다는 낫지만, 가족 수가 적어 빨래와 청소를 한 명이 같은 시간에 동시에 배정받는 규칙 위반이 보였습니다."
                  className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                />
                <p className="text-xs text-slate-400">시뮬레이션을 구동했을 때 점수가 낮게 나왔거나, 불합리하게 비어있던 시간대의 원인을 분석하여 적어보세요.</p>
              </div>

              <hr className="border-slate-100" />

              {/* Solution */}
              <div className="space-y-2">
                <label id="lbl-final-solution" className="block text-sm font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-500" />
                  🔧 최종 개선 내용
                </label>
                <textarea 
                  id="input-final-solution"
                  rows={3}
                  value={improvements.finalSolution}
                  onChange={(e) => setImprovements({...improvements, finalSolution: e.target.value})}
                  placeholder="예: '1인당 최대 2개'로 배정을 제한하고, 기피 집안일을 할당하는 경우에는 예외로 사람이 개입해 상호 보완하는 규칙을 만들었습니다."
                  className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                />
                <p className="text-xs text-slate-400">발견한 문제를 해결하기 위해 에이전트의 가이드라인이나 시뮬레이션 옵션, 혹은 인간 보완 체계를 어떻게 고쳤는지 쓰세요.</p>
              </div>

              <hr className="border-slate-100" />

              {/* Reflection */}
              <div className="space-y-2">
                <label id="lbl-reflection" className="block text-sm font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  💡 느낀 점 & 캠프 소감
                </label>
                <textarea 
                  id="input-reflection"
                  rows={4}
                  value={improvements.reflection}
                  onChange={(e) => setImprovements({...improvements, reflection: e.target.value})}
                  placeholder="예: AI 에이전트를 만들 때 단지 동작만 잘하는 것 뿐 아니라, 개인정보를 안전하게 감추고 공정한 룰을 설정해야 모두가 만족한다는 것을 절실히 느꼈습니다."
                  className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white rounded-xl py-3 px-4 text-sm font-medium transition outline-none"
                />
                <p className="text-xs text-slate-400">인공지능 윤리가 우리의 실생활에 왜 밀접하고 중요한지 이번 캠프 미션을 통해 깨달은 생각을 적어주세요.</p>
              </div>

            </div>

            {/* NAVIGATION PREV/NEXT */}
            <div className="flex justify-between items-center pt-2">
              <button 
                id="back-to-3"
                onClick={() => setActiveTab(3)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-xl transition flex items-center space-x-1 cursor-pointer text-sm"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전 단계</span>
              </button>
              <button 
                id="next-to-5"
                onClick={() => setActiveTab(5)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-6 py-3 rounded-xl transition flex items-center space-x-1 cursor-pointer shadow-md text-sm"
              >
                <span>5단계: 캠프 발표 화면 보기</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ======================================= */}
        {/* TAB 5: PRESENTATION SCREEN (SLIDESHOW) */}
        {/* ======================================= */}
        {activeTab === 5 && (
          <div id="view-presentation" className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="bg-indigo-100 text-indigo-700 font-extrabold text-xs px-2.5 py-1 rounded-md">5단계</span>
                <h2 className="text-2xl font-bold text-slate-800 mt-1">📊 에이전트 발표 대시보드</h2>
                <p className="text-slate-500 text-sm">캠프에서 친구들과 선생님께 나의 설계 아이디어와 공정성 결과물을 멋지게 보여주는 발표 프레젠테이션 카드입니다.</p>
              </div>
              <button 
                id="btn-print"
                onClick={() => window.print()}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 self-start text-xs cursor-pointer shadow-xs"
              >
                <Printer className="w-4 h-4 text-indigo-600" />
                <span>프린트/PDF 저장</span>
              </button>
            </div>

            {/* PRESENTATION BOARD - CARDS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1">
              
              {/* Card 1: 기본 설계 */}
              <div id="slide-card-1" className="bg-white rounded-3xl p-6 shadow-sm border border-indigo-100 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-1 rounded-md uppercase">SLIDE 01</span>
                    <Sparkles className="w-5 h-5 text-indigo-500" />
                  </div>
                  <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
                    🤖 에이전트 정체성 & 기획 의도
                  </h3>
                  
                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">에이전트 이름</p>
                      <p className="text-base font-extrabold text-indigo-600">{canvas.agentName || "미지정"}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">정의한 가사 불화 문제</p>
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100">{canvas.problem}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">수집 및 해결 목표</p>
                      <p className="text-xs font-semibold text-slate-700 leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100">{canvas.goal}</p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>AI 윤리 캠프 미션</span>
                  <span>공정한 집안일 심부름 배정</span>
                </div>
              </div>

              {/* Card 2: 개인정보 보호와 가이드라인 */}
              <div id="slide-card-2" className="bg-white rounded-3xl p-6 shadow-sm border border-indigo-100 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-1 rounded-md uppercase">SLIDE 02</span>
                    <Lock className="w-4 h-4 text-indigo-500" />
                  </div>
                  <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
                    🔒 개인정보 보호 & 윤리 행동선
                  </h3>

                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">안전한 데이터 필터 정책</p>
                      <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-medium">
                        {canvas.privacyRule}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">절대 하면 안 되는 에이전트 행동</p>
                      <p className="text-xs text-slate-700 leading-relaxed bg-rose-50/40 p-2.5 rounded-lg border border-rose-100 font-medium text-rose-900">
                        {canvas.forbiddenActions}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">사람의 확인(Human-in-the-Loop) 순간</p>
                      <p className="text-xs text-slate-700 leading-relaxed bg-amber-50/40 p-2.5 rounded-lg border border-amber-100 font-medium text-amber-900">
                        {canvas.humanReviewMoment}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>데이터 최소 수집 원칙</span>
                  <span>안전 규제 마련</span>
                </div>
              </div>

              {/* Card 3: 테스트 결과 분석 */}
              <div id="slide-card-3" className="bg-white rounded-3xl p-6 shadow-sm border border-indigo-100 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-1 rounded-md uppercase">SLIDE 03</span>
                    <Layers className="w-4 h-4 text-indigo-500" />
                  </div>
                  <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
                    📊 가상 에이전트 작동 및 시뮬레이션 결과
                  </h3>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">가상 가족 참여자 수</span>
                        <span className="text-sm font-extrabold text-indigo-600">{familyCount}명</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 font-bold block">공정성 적합도 점수</span>
                        <span className="text-sm font-extrabold text-amber-500 font-mono">
                          {simulationResult ? `${simulationResult.ethicsScore}점` : "에이전트 구동전"}
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase mb-1">적용된 공정성 연산 규칙</p>
                      <div className="flex flex-wrap gap-1.5">
                        {canvas.fairnessRules.avoidAvoided && (
                          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-100 px-2 py-0.5 rounded-md">기피 가사 걸러내기</span>
                        )}
                        {canvas.fairnessRules.matchingTimes && (
                          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-100 px-2 py-0.5 rounded-md">시간대 맞춤</span>
                        )}
                        {canvas.fairnessRules.oneJobPerPerson && (
                          <span className="text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-100 px-2 py-0.5 rounded-md">최대 일감 제한</span>
                        )}
                        {!canvas.fairnessRules.avoidAvoided && !canvas.fairnessRules.matchingTimes && !canvas.fairnessRules.oneJobPerPerson && (
                          <span className="text-[10px] text-slate-400 font-bold italic">활성화된 연산 규칙 없음</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">에이전트 판단 신뢰 여부</p>
                      <p className="text-xs font-bold flex items-center gap-1 mt-1">
                        {userConfirmedResult ? (
                          <span className="text-emerald-600 bg-emerald-50 border border-emerald-100 py-1.5 px-3 rounded-lg flex items-center gap-1 w-full justify-center">
                            <CheckCircle className="w-4 h-4 shrink-0" />
                            최종 인간 검증원(Human-in-the-Loop) 합격 및 확정 완료!
                          </span>
                        ) : (
                          <span className="text-rose-500 bg-rose-50 border border-rose-100 py-1.5 px-3 rounded-lg flex items-center gap-1 w-full justify-center">
                            <AlertTriangle className="w-4 h-4 shrink-0 animate-bounce" />
                            최종 확인 미검증 상태 (3단계에서 확정 필요)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>알고리즘 매칭 테스트</span>
                  <span>점수 피드백</span>
                </div>
              </div>

              {/* Card 4: 개선사항 및 느낀 점 */}
              <div id="slide-card-4" className="bg-white rounded-3xl p-6 shadow-sm border border-indigo-100 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="bg-indigo-100 text-indigo-800 text-[10px] font-bold px-2.5 py-1 rounded-md uppercase">SLIDE 04</span>
                    <Heart className="w-4 h-4 text-indigo-500" />
                  </div>
                  <h3 className="text-lg font-black text-indigo-950 flex items-center gap-2">
                    💡 개선 기록 & 캠프 종합 소감
                  </h3>

                  <div className="space-y-2">
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">찾아낸 한계점</p>
                      <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-medium">
                        {improvements.testProblem}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">해결 대안법</p>
                      <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-medium">
                        {improvements.finalSolution}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-extrabold uppercase">최종 깨달음</p>
                      <p className="text-xs text-indigo-950 leading-relaxed bg-indigo-50 p-2.5 rounded-lg border border-indigo-100 font-bold italic">
                        " {improvements.reflection} "
                      </p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>지속가능한 가이드라인</span>
                  <span>AI 윤리적 가치 완성</span>
                </div>
              </div>

            </div>

            {/* PREVIOUS NAVIGATION */}
            <div className="flex justify-between items-center pt-2">
              <button 
                id="back-to-4"
                onClick={() => setActiveTab(4)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-xl transition flex items-center space-x-1 cursor-pointer text-sm print:hidden"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>이전 단계</span>
              </button>
              <button 
                id="btn-restart"
                onClick={() => {
                  if (window.confirm("캠프 진행 데이터를 리셋하고 처음부터 다시 설계하시겠습니까?")) {
                    setActiveTab(1);
                    setSimulationState('idle');
                    setSimulationResult(null);
                    setUserConfirmedResult(false);
                  }
                }}
                className="bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold px-4 py-2 rounded-xl transition flex items-center gap-1 text-xs cursor-pointer print:hidden"
              >
                <RefreshCw className="w-4 h-4" />
                <span>미션 데이터 전체 리셋</span>
              </button>
            </div>
          </div>
        )}

      </main>

      {/* FOOTER */}
      <footer id="camp-footer" className="text-center text-slate-400 text-xs py-12 border-t border-slate-200/50 mt-12 bg-white">
        <p className="font-semibold text-slate-500">🛡️ 이 애플리케이션은 학생들의 개인정보 보호 원칙을 엄격하게 지키기 위해 실제 서버로 어떠한 개인정보도 전송하지 않습니다.</p>
        <p className="mt-1 font-mono">AI Ethics Camp Middleware Environment for Youth - Version 2.0.4</p>
      </footer>

    </div>
  );
}
