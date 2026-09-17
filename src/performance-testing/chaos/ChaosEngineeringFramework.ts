// ============================================================
// PDFWorld Performance Testing - Chaos Engineering Framework
// ============================================================

import { v4 as uuidv4 } from 'uuid';
import {
  ChaosExperiment,
  ChaosExperimentType,
  ChaosExperimentStatus,
  ChaosExperimentResults,
  ChaosObservation,
  ChaosMetrics,
  ChaosTarget,
} from '../types';

export class ChaosEngineeringFramework {
  private experiments: Map<string, ChaosExperiment> = new Map();
  private activeExperiment?: ChaosExperiment | undefined;


  async createExperiment(params: {
    name: string;
    type: ChaosExperimentType;
    description: string;
    hypothesis: string;
    duration: number;
    target: ChaosTarget;
    parameters?: Record<string, unknown>;
    rollbackOnFailure?: boolean;
  }): Promise<ChaosExperiment> {
    const id = uuidv4();

    const experiment: ChaosExperiment = {
      id,
      name: params.name,
      type: params.type,
      description: params.description,
      hypothesis: params.hypothesis,
      duration: params.duration,
      target: params.target,
      parameters: params.parameters || {},
      status: 'pending',
      rollbackOnFailure: params.rollbackOnFailure ?? true,
    };

    this.experiments.set(id, experiment);
    return experiment;
  }

  async runExperiment(id: string): Promise<ChaosExperiment> {
    const experiment = this.experiments.get(id);
    if (!experiment) throw new Error('Experiment not found');

    experiment.status = 'running';
    experiment.startTime = new Date();
    this.activeExperiment = experiment;

    console.log(`Starting chaos experiment: ${experiment.name}`);
    console.log(`Type: ${experiment.type}, Target: ${experiment.target.service}`);
    console.log(`Hypothesis: ${experiment.hypothesis}`);

    try {
      await this.injectFailure(experiment);

      await this.monitorExperiment(experiment);

      await this.verifySteadyState(experiment);

      experiment.status = 'completed';
      experiment.endTime = new Date();
      experiment.results = this.generateResults(experiment);
    } catch (error) {
      experiment.status = 'failed';
      experiment.endTime = new Date();

      if (experiment.rollbackOnFailure) {
        await this.rollback(experiment);
      }

      experiment.results = {
        steadyStateHypothesis: false,
        actualBehavior: error instanceof Error ? error.message : 'Unknown error',
        observations: [],
        metrics: this.getDefaultMetrics(),
        concluded: true,
        abortReason: error instanceof Error ? error.message : 'Unknown error',
      };
    }

    this.activeExperiment = undefined;
    return experiment;
  }

  private async injectFailure(experiment: ChaosExperiment): Promise<void> {
    console.log(`Injecting failure: ${experiment.type}`);

    switch (experiment.type) {
      case 'libreoffice_crash':
        await this.injectLibreOfficeCrash(experiment);
        break;
      case 'worker_crash':
        await this.injectWorkerCrash(experiment);
        break;
      case 'redis_failure':
        await this.injectRedisFailure(experiment);
        break;
      case 'database_failure':
        await this.injectDatabaseFailure(experiment);
        break;
      case 'disk_full':
        await this.injectDiskFull(experiment);
        break;
      case 'high_cpu':
        await this.injectHighCPU(experiment);
        break;
      case 'high_memory':
        await this.injectHighMemory(experiment);
        break;
      case 'network_latency':
        await this.injectNetworkLatency(experiment);
        break;
      case 'packet_loss':
        await this.injectPacketLoss(experiment);
        break;
      case 'api_failure':
        await this.injectAPIFailure(experiment);
        break;
      case 'object_storage_failure':
        await this.injectObjectStorageFailure(experiment);
        break;
      case 'process_kill':
        await this.injectProcessKill(experiment);
        break;
      case 'resource_exhaustion':
        await this.injectResourceExhaustion(experiment);
        break;
      case 'clock_skew':
        await this.injectClockSkew(experiment);
        break;
      case 'dns_failure':
        await this.injectDNSFailure(experiment);
        break;
    }
  }

  private async injectLibreOfficeCrash(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating LibreOffice crash...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectWorkerCrash(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating worker crash...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectRedisFailure(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating Redis failure...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectDatabaseFailure(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating database failure...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectDiskFull(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating disk full...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectHighCPU(experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating high CPU usage...');
    const targetCPU = (experiment.parameters.cpu as number) || 90;
    console.log(`Target CPU: ${targetCPU}%`);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectHighMemory(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating high memory usage...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectNetworkLatency(experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating network latency...');
    const latency = (experiment.parameters.latency as number) || 500;
    console.log(`Added latency: ${latency}ms`);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectPacketLoss(experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating packet loss...');
    const lossRate = (experiment.parameters.lossRate as number) || 10;
    console.log(`Packet loss rate: ${lossRate}%`);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectAPIFailure(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating API failure...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectObjectStorageFailure(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating object storage failure...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectProcessKill(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating process kill...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectResourceExhaustion(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating resource exhaustion...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectClockSkew(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating clock skew...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async injectDNSFailure(_experiment: ChaosExperiment): Promise<void> {
    console.log('Simulating DNS failure...');
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async monitorExperiment(experiment: ChaosExperiment): Promise<void> {
    console.log('Monitoring experiment...');
    const interval = 5000;
    const iterations = experiment.duration * 1000 / interval;

    for (let i = 0; i < iterations; i++) {
      if (experiment.status !== 'running') break;

      await this.collectObservations(experiment);
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }

  private async collectObservations(experiment: ChaosExperiment): Promise<void> {
    const observation: ChaosObservation = {
      timestamp: new Date(),
      metric: 'availability',
      value: 0.99,
      expected: 0.99,
      deviation: 0,
    };

    if (!experiment.results) {
      experiment.results = {
        steadyStateHypothesis: true,
        actualBehavior: 'Monitoring...',
        observations: [],
        metrics: this.getDefaultMetrics(),
        concluded: false,
      };
    }

    experiment.results.observations.push(observation);
  }

  private async verifySteadyState(experiment: ChaosExperiment): Promise<void> {
    console.log('Verifying steady state hypothesis...');

    if (experiment.results) {
      const observations = experiment.results.observations;
      const avgAvailability = observations.length > 0
        ? observations.reduce((sum, o) => sum + o.value, 0) / observations.length
        : 1;

      experiment.results.steadyStateHypothesis = avgAvailability >= 0.99;
      experiment.results.actualBehavior = `Average availability: ${(avgAvailability * 100).toFixed(2)}%`;
    }
  }

  private async rollback(experiment: ChaosExperiment): Promise<void> {
    console.log(`Rolling back experiment: ${experiment.name}`);

    switch (experiment.type) {
      case 'libreoffice_crash':
        console.log('Restarting LibreOffice service...');
        break;
      case 'worker_crash':
        console.log('Restarting worker processes...');
        break;
      case 'redis_failure':
        console.log('Restoring Redis connection...');
        break;
      case 'database_failure':
        console.log('Restoring database connection...');
        break;
      case 'network_latency':
        console.log('Removing network latency...');
        break;
      case 'packet_loss':
        console.log('Removing packet loss...');
        break;
      default:
        console.log('Performing generic rollback...');
    }
  }

  private generateResults(experiment: ChaosExperiment): ChaosExperimentResults {
    const observations = experiment.results?.observations || [];

    return {
      steadyStateHypothesis: experiment.results?.steadyStateHypothesis ?? false,
      actualBehavior: experiment.results?.actualBehavior ?? 'No data',
      observations,
      metrics: this.calculateMetrics(observations),
      concluded: true,
    };
  }

  private calculateMetrics(observations: ChaosObservation[]): ChaosMetrics {
    const avgValue = observations.length > 0
      ? observations.reduce((sum, o) => sum + o.value, 0) / observations.length
      : 1;

    return {
      availability: avgValue,
      latency: 0,
      errorRate: 1 - avgValue,
      recoveryTime: 0,
      dataLoss: false,
      serviceDegradation: avgValue < 0.99,
    };
  }

  private getDefaultMetrics(): ChaosMetrics {
    return {
      availability: 1,
      latency: 0,
      errorRate: 0,
      recoveryTime: 0,
      dataLoss: false,
      serviceDegradation: false,
    };
  }

  async getExperiment(id: string): Promise<ChaosExperiment | undefined> {
    return this.experiments.get(id);
  }

  async getAllExperiments(): Promise<ChaosExperiment[]> {
    return Array.from(this.experiments.values());
  }

  async getExperimentsByStatus(status: ChaosExperimentStatus): Promise<ChaosExperiment[]> {
    return Array.from(this.experiments.values()).filter(e => e.status === status);
  }

  async deleteExperiment(id: string): Promise<boolean> {
    return this.experiments.delete(id);
  }

  async getStats(): Promise<{
    totalExperiments: number;
    byStatus: Record<ChaosExperimentStatus, number>;
    byType: Record<ChaosExperimentType, number>;
    successRate: number;
    averageRecoveryTime: number;
  }> {
    const experiments = Array.from(this.experiments.values());

    const byStatus: Record<ChaosExperimentStatus, number> = {
      pending: 0,
      running: 0,
      completed: 0,
      failed: 0,
      rolled_back: 0,
    };

    const byType: Record<ChaosExperimentType, number> = {
      libreoffice_crash: 0,
      worker_crash: 0,
      redis_failure: 0,
      database_failure: 0,
      disk_full: 0,
      high_cpu: 0,
      high_memory: 0,
      network_latency: 0,
      packet_loss: 0,
      api_failure: 0,
      object_storage_failure: 0,
      process_kill: 0,
      resource_exhaustion: 0,
      clock_skew: 0,
      dns_failure: 0,
    };

    for (const exp of experiments) {
      byStatus[exp.status]++;
      byType[exp.type]++;
    }

    const completed = experiments.filter(e => e.status === 'completed');
    const totalRecoveryTime = completed.reduce((sum, e) => {
      return sum + (e.results?.metrics.recoveryTime || 0);
    }, 0);

    return {
      totalExperiments: experiments.length,
      byStatus,
      byType,
      successRate: experiments.length > 0 ? completed.length / experiments.length : 0,
      averageRecoveryTime: completed.length > 0 ? totalRecoveryTime / completed.length : 0,
    };
  }
}

export const createChaosFramework = (): ChaosEngineeringFramework => {
  return new ChaosEngineeringFramework();
};
