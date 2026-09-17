/**
 * EngineSelector - UI component for selecting conversion engine
 *
 * This component allows users to select which conversion engine to use.
 * It displays available engines and their capabilities.
 */

import React from 'react';
import type { EngineType } from '../../lib/engines/conversion/conversionEngine';
import type { EngineStatus } from '../../hooks/useConversionEngine';

/**
 * Engine info
 */
interface EngineInfo {
  readonly type: EngineType;
  readonly name: string;
  readonly description: string;
  readonly capabilities: readonly string[];
}

/**
 * Available engines
 */
const ENGINES: readonly EngineInfo[] = [
  {
    type: 'client',
    name: 'Client Engine',
    description: 'Browser-based conversion using JavaScript libraries',
    capabilities: [
      'Word to PDF',
      'Excel to PDF',
      'PowerPoint to PDF',
      'PDF to Word',
      'PDF to PowerPoint',
      'PDF to Excel',
      'Offline support',
    ],
  },
  {
    type: 'local',
    name: 'Local Office Engine',
    description: 'High-fidelity conversion using local LibreOffice installation',
    capabilities: [
      'Word to PDF',
      'Excel to PDF',
      'PowerPoint to PDF',
      'PDF to Word',
      'PDF to PowerPoint',
      'PDF to Excel',
      'Font embedding',
      'Layout preservation',
      'High fidelity',
    ],
  },
  {
    type: 'cloud',
    name: 'Cloud Office Engine',
    description: 'High-fidelity conversion using cloud services (CloudConvert, Zamzar)',
    capabilities: [
      'Word to PDF',
      'Excel to PDF',
      'PowerPoint to PDF',
      'PDF to Word',
      'PDF to PowerPoint',
      'PDF to Excel',
      'Font embedding',
      'Layout preservation',
      'High fidelity',
      'Scalable',
    ],
  },
];

/**
 * EngineSelector props
 */
export interface EngineSelectorProps {
  /**
   * Currently selected engine type
   */
  readonly selectedEngine?: EngineType;

  /**
   * Available engine types
   */
  readonly availableEngines: readonly EngineType[];

  /**
   * Current engine status
   */
  readonly status: EngineStatus;

  /**
   * Callback when engine is selected
   */
  readonly onSelect?: (type: EngineType) => void;

  /**
   * Show capabilities
   */
  readonly showCapabilities?: boolean;

  /**
   * Disabled state
   */
  readonly disabled?: boolean;

  /**
   * CSS class name
   */
  readonly className?: string;
}

/**
 * EngineSelector component
 *
 * @example
 * ```tsx
 * <EngineSelector
 *   selectedEngine="client"
 *   availableEngines={['client', 'local', 'cloud']}
 *   status="ready"
 *   onSelect={(type) => console.log('Selected:', type)}
 * />
 * ```
 */
export const EngineSelector: React.FC<EngineSelectorProps> = ({
  selectedEngine,
  availableEngines,
  status,
  onSelect,
  showCapabilities = true,
  disabled = false,
  className = '',
}) => {
  const isAvailable = (type: EngineType): boolean => {
    return availableEngines.includes(type);
  };

  const getStatusColor = (type: EngineType): string => {
    if (!isAvailable(type)) return 'text-gray-400';
    if (selectedEngine === type && status === 'ready') return 'text-green-600';
    if (selectedEngine === type && status === 'converting') return 'text-blue-600';
    return 'text-gray-600';
  };

  const getStatusBadge = (type: EngineType): string => {
    if (!isAvailable(type)) return 'Unavailable';
    if (selectedEngine === type && status === 'ready') return 'Active';
    if (selectedEngine === type && status === 'converting') return 'Converting';
    return 'Available';
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <h3 className="text-lg font-semibold text-gray-800">
        Conversion Engine
      </h3>

      <div className="space-y-2">
        {ENGINES.map((engine) => {
          const available = isAvailable(engine.type);
          const isSelected = selectedEngine === engine.type;
          const isDisabled = disabled || !available;

          return (
            <div
              key={engine.type}
              className={`
                p-3 rounded-lg border transition-all
                ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}
                ${available && !disabled ? 'cursor-pointer hover:border-blue-300' : 'opacity-50'}
                ${isDisabled ? 'pointer-events-none' : ''}
              `}
              onClick={() => {
                if (available && !disabled && onSelect) {
                  onSelect(engine.type);
                }
              }}
              role="button"
              tabIndex={isDisabled ? -1 : 0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (available && !disabled && onSelect) {
                    onSelect(engine.type);
                  }
                }
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`
                    w-3 h-3 rounded-full
                    ${isSelected ? 'bg-blue-500' : available ? 'bg-gray-300' : 'bg-gray-200'}
                  `} />
                  <div>
                    <div className="font-medium text-gray-800">{engine.name}</div>
                    <div className="text-sm text-gray-500">{engine.description}</div>
                  </div>
                </div>

                <span className={`text-xs font-medium ${getStatusColor(engine.type)}`}>
                  {getStatusBadge(engine.type)}
                </span>
              </div>

              {showCapabilities && available && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {engine.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="px-2 py-0.5 text-xs bg-gray-100 text-gray-600 rounded"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {status === 'error' && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200">
          <p className="text-sm text-red-600">
            Engine initialization failed. Please try again.
          </p>
        </div>
      )}

      {status === 'initializing' && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-600">
            Initializing conversion engine...
          </p>
        </div>
      )}
    </div>
  );
};

export default EngineSelector;
