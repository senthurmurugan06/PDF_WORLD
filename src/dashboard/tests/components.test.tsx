// @ts-nocheck
// ============================================================
// PDFWorld Dashboard - Component Tests
// ============================================================

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusCard, MetricCard, ServiceStatus } from '../Components/StatusCard';
import { Gauge, Sparkline } from '../Components/Charts';

describe('StatusCard', () => {
  it('renders title and value', () => {
    render(
      <StatusCard
        title="Active Users"
        value={125}
        icon="👥"
        status="healthy"
      />
    );
    
    expect(screen.getByText('Active Users')).toBeInTheDocument();
    expect(screen.getByText('125')).toBeInTheDocument();
  });

  it('renders trend when provided', () => {
    render(
      <StatusCard
        title="Conversions"
        value={1000}
        icon="📄"
        trend={{ value: 12, isPositive: true }}
        status="healthy"
      />
    );
    
    expect(screen.getByText('↑ 12%')).toBeInTheDocument();
  });

  it('renders negative trend', () => {
    render(
      <StatusCard
        title="Errors"
        value={50}
        icon="❌"
        trend={{ value: 8, isPositive: false }}
        status="warning"
      />
    );
    
    expect(screen.getByText('↓ 8%')).toBeInTheDocument();
  });

  it('applies correct status styles', () => {
    const { container } = render(
      <StatusCard
        title="Test"
        value="Test"
        icon="🧪"
        status="critical"
      />
    );
    
    expect(container.firstChild).toHaveClass('bg-red-50');
  });
});

describe('MetricCard', () => {
  it('renders label and value', () => {
    render(
      <MetricCard
        label="CPU Usage"
        value={75}
        unit="%"
        max={100}
      />
    );
    
    expect(screen.getByText('CPU Usage')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });

  it('renders progress bar when max is provided', () => {
    const { container } = render(
      <MetricCard
        label="Memory"
        value={60}
        unit="GB"
        max={100}
        showBar={true}
      />
    );
    
    const progressBar = container.querySelector('.h-2');
    expect(progressBar).toBeInTheDocument();
  });
});

describe('ServiceStatus', () => {
  it('renders service name and status', () => {
    render(
      <ServiceStatus
        name="API Server"
        status="healthy"
        latency={15}
      />
    );
    
    expect(screen.getByText('API Server')).toBeInTheDocument();
    expect(screen.getByText('Operational')).toBeInTheDocument();
    expect(screen.getByText('15ms')).toBeInTheDocument();
  });

  it('renders degraded status', () => {
    render(
      <ServiceStatus
        name="Worker"
        status="degraded"
      />
    );
    
    expect(screen.getByText('Degraded')).toBeInTheDocument();
  });

  it('renders down status', () => {
    render(
      <ServiceStatus
        name="Database"
        status="down"
      />
    );
    
    expect(screen.getByText('Down')).toBeInTheDocument();
  });
});

describe('Gauge', () => {
  it('renders value and label', () => {
    render(
      <Gauge
        value={75}
        label="CPU"
        size={100}
      />
    );
    
    expect(screen.getByText('75.0%')).toBeInTheDocument();
    expect(screen.getByText('CPU')).toBeInTheDocument();
  });

  it('renders SVG element', () => {
    const { container } = render(
      <Gauge
        value={50}
        label="Memory"
        size={120}
      />
    );
    
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('width', '120');
    expect(svg).toHaveAttribute('height', '120');
  });

  it('applies red color for high values', () => {
    const { container } = render(
      <Gauge
        value={95}
        label="CPU"
        size={100}
      />
    );
    
    const circle = container.querySelector('circle:nth-child(2)');
    expect(circle).toHaveAttribute('stroke', '#EF4444');
  });

  it('applies yellow color for medium values', () => {
    const { container } = render(
      <Gauge
        value={75}
        label="CPU"
        size={100}
      />
    );
    
    const circle = container.querySelector('circle:nth-child(2)');
    expect(circle).toHaveAttribute('stroke', '#F59E0B');
  });
});

describe('Sparkline', () => {
  it('renders SVG with polyline', () => {
    const { container } = render(
      <Sparkline
        data={[10, 20, 15, 25, 30]}
        color="#3B82F6"
        height={40}
        width={100}
      />
    );
    
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    
    const polyline = container.querySelector('polyline');
    expect(polyline).toBeInTheDocument();
  });

  it('applies custom color', () => {
    const { container } = render(
      <Sparkline
        data={[10, 20, 15, 25, 30]}
        color="#10B981"
      />
    );
    
    const polyline = container.querySelector('polyline');
    expect(polyline).toHaveAttribute('stroke', '#10B981');
  });
});
