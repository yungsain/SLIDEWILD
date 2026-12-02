import React, { useState } from 'react';
import { Check, Code2, Copy, Layers, Package, ShieldCheck, X } from 'lucide-react';
import {
  UNITY_ASSET_PIPELINE,
  UNITY_CSHARP_SCRIPTS,
  UNITY_PACKAGES,
  UNITY_QA_LOG,
  UNITY_SCENE_STEPS,
} from '../unity/unityBlueprintData';

interface UnityKitModalProps {
  open: boolean;
  onClose: () => void;
}

type KitTab = 'scripts' | 'scene' | 'packages' | 'qa';

export const UnityKitModal: React.FC<UnityKitModalProps> = ({ open, onClose }) => {
  const [activeTab, setActiveTab] = useState<KitTab>('scripts');
  const [selectedScriptId, setSelectedScriptId] = useState<string>(
    UNITY_CSHARP_SCRIPTS[0].id,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const activeScript =
    UNITY_CSHARP_SCRIPTS.find((s) => s.id === selectedScriptId) ??
    UNITY_CSHARP_SCRIPTS[0];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in non-HTTPS or headless environment
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unity 6 LTS URP Phase 1 C# Studio Kit"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 md:p-6 pointer-events-auto"
    >
      <div className="flex flex-col w-full max-w-6xl h-[88vh] rounded-xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-slate-950">
          <div>
            <h2 className="font-display text-lg md:text-xl font-extrabold tracking-tight text-white">
              SLIDEWILD — Unity 6 LTS (URP) Phase 1 Production Kit
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Offline-first Android C# + Wi-Fi LAN multiplayer architecture · {UNITY_CSHARP_SCRIPTS.length} Unity 6 URP scripts · Browser runs the interactive 2.2 km WebGL game
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Unity Kit"
            className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-slate-800 bg-slate-900/90 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('scripts')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'scripts'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            C# Scripts ({UNITY_CSHARP_SCRIPTS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scene')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'scene'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Scene Setup
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('packages')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'packages'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Packages & Assets
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('qa')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'qa'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            QA & Dev Log
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {activeTab === 'scripts' && (
            <div className="grid grid-cols-1 md:grid-cols-12 h-full">
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 overflow-y-auto kit-scroll p-3 space-y-1.5 bg-slate-950/60 max-h-48 md:max-h-none">
                {UNITY_CSHARP_SCRIPTS.map((script) => {
                  const active = script.id === activeScript.id;
                  return (
                    <button
                      key={script.id}
                      type="button"
                      onClick={() => setSelectedScriptId(script.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors border ${
                        active
                          ? 'bg-slate-800 border-amber-500/70 text-white'
                          : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-bold truncate">
                          {script.fileName}
                        </span>
                        <span className="text-[11px] text-amber-400 shrink-0">
                          {script.system}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {script.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="md:col-span-8 flex flex-col h-full min-h-0 bg-slate-950">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-800 bg-slate-900/60">
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-xs font-bold text-amber-400 truncate">
                      {activeScript.path}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {activeScript.summary}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(activeScript.code, activeScript.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white shrink-0"
                  >
                    {copiedId === activeScript.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy C#
                      </>
                    )}
                  </button>
                </div>
                <pre className="flex-1 overflow-auto kit-scroll p-4 text-xs leading-relaxed font-mono-tabular text-slate-200 select-text">
                  <code>{activeScript.code}</code>
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'scene' && (
            <div className="h-full overflow-y-auto kit-scroll p-6 space-y-4">
              <div className="max-w-3xl space-y-4">
                <h3 className="font-display text-base font-bold text-white">
                  Unity 6 URP Phase 1 Scene Assembly Steps
                </h3>
                {UNITY_SCENE_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="p-4 rounded-lg border border-slate-800 bg-slate-950/70"
                  >
                    <h4 className="font-display text-sm font-bold text-amber-400">
                      {item.step}
                    </h4>
                    <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'packages' && (
            <div className="h-full overflow-y-auto kit-scroll p-6 space-y-6">
              <div>
                <h3 className="font-display text-base font-bold text-white mb-3">
                  Required Unity Package Manager Dependencies
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {UNITY_PACKAGES.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="p-4 rounded-lg border border-slate-800 bg-slate-950/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">
                          {pkg.name}
                        </span>
                        <span className="font-mono-tabular text-xs text-sky-400">
                          {pkg.version}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-slate-500 mt-0.5">
                        {pkg.id}
                      </div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        {pkg.purpose}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-white mb-3">
                  3D Character, Terrain & Animation Asset Pipeline
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {UNITY_ASSET_PIPELINE.map((asset) => (
                    <div
                      key={asset.category}
                      className="p-4 rounded-lg border border-slate-800 bg-slate-950/70"
                    >
                      <div className="text-xs font-semibold text-amber-400">
                        {asset.category}
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {asset.recommendation}
                      </div>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                        {asset.notes}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'qa' && (
            <div className="h-full overflow-y-auto kit-scroll p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-slate-800 bg-slate-950/70">
                  <h4 className="font-display text-sm font-bold text-emerald-400 mb-2.5">
                    Phase 1 Prototype Verified
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                    {UNITY_QA_LOG.completedInPrototype.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-800 bg-slate-950/70">
                  <h4 className="font-display text-sm font-bold text-sky-400 mb-2.5">
                    Android Performance Targets
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                    {UNITY_QA_LOG.androidPerfChecklist.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-lg border border-slate-800 bg-slate-950/70">
                  <h4 className="font-display text-sm font-bold text-amber-400 mb-2.5">
                    Next Production Milestones
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                    {UNITY_QA_LOG.nextUnityMilestones.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
