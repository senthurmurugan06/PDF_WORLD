"""
PDFWorld Performance App - Profiler

Memory, CPU, and I/O profiling utilities for conversion pipeline analysis.
"""

import os
import time
import tempfile
import shutil
import logging
from contextlib import contextmanager
from typing import Dict, Any, Optional

logger = logging.getLogger('performance')


class MemoryProfiler:
    """Track memory usage during operations"""

    def __init__(self):
        self._snapshots = []

    def _get_memory_mb(self) -> float:
        """Get current process memory in MB"""
        try:
            import psutil
            proc = psutil.Process(os.getpid())
            return proc.memory_info().rss / (1024 * 1024)
        except ImportError:
            try:
                import resource
                return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
            except Exception:
                return 0

    @contextmanager
    def profile(self, operation_name: str):
        """
        Context manager to profile memory usage.

        Usage:
            profiler = MemoryProfiler()
            with profiler.profile('docx_conversion'):
                convert_docx_to_pdf(input_path, output_path)
            report = profiler.get_report()
        """
        start_mem = self._get_memory_mb()
        start_time = time.time()

        snapshot = {
            'operation': operation_name,
            'start_memory_mb': start_mem,
            'start_time': start_time,
        }

        try:
            yield snapshot
        finally:
            end_mem = self._get_memory_mb()
            end_time = time.time()
            snapshot.update({
                'end_memory_mb': end_mem,
                'delta_memory_mb': end_mem - start_mem,
                'duration_seconds': end_time - start_time,
                'peak_memory_mb': max(start_mem, end_mem),
            })
            self._snapshots.append(snapshot)
            logger.info(
                f'MEMORY_PROFILE: {operation_name} '
                f'delta={snapshot["delta_memory_mb"]:.1f}MB '
                f'duration={snapshot["duration_seconds"]:.3f}s'
            )

    def get_report(self) -> Dict[str, Any]:
        """Get memory profiling report"""
        if not self._snapshots:
            return {'operations': [], 'total_delta_mb': 0}

        total_delta = sum(s.get('delta_memory_mb', 0) for s in self._snapshots)
        return {
            'operations': self._snapshots,
            'total_delta_mb': total_delta,
            'peak_delta_mb': max(s.get('delta_memory_mb', 0) for s in self._snapshots),
        }

    def clear(self):
        self._snapshots.clear()


class DiskIOProfiler:
    """Track disk I/O during file operations"""

    def __init__(self):
        self._measurements = []

    @contextmanager
    def profile(self, operation_name: str):
        """Profile disk I/O for a file operation"""
        start_time = time.time()
        start_disk_io = self._get_disk_io()

        snapshot = {
            'operation': operation_name,
            'start_time': start_time,
        }

        try:
            yield snapshot
        finally:
            end_time = time.time()
            end_disk_io = self._get_disk_io()

            snapshot.update({
                'duration_seconds': end_time - start_time,
                'read_mb': (end_disk_io.get('read_bytes', 0) - start_disk_io.get('read_bytes', 0)) / (1024 * 1024),
                'write_mb': (end_disk_io.get('write_bytes', 0) - start_disk_io.get('write_bytes', 0)) / (1024 * 1024),
            })
            self._measurements.append(snapshot)

    def _get_disk_io(self) -> Dict[str, float]:
        """Get disk I/O counters"""
        try:
            import psutil
            io = psutil.disk_io_counters()
            return {
                'read_bytes': io.read_bytes if io else 0,
                'write_bytes': io.write_bytes if io else 0,
            }
        except (ImportError, AttributeError):
            return {'read_bytes': 0, 'write_bytes': 0}

    def get_report(self) -> Dict[str, Any]:
        return {'measurements': self._measurements}


class ConversionProfiler:
    """Profile each stage of the conversion pipeline"""

    def __init__(self):
        self._stages = []

    @contextmanager
    def stage(self, stage_name: str):
        """Profile a conversion stage"""
        start_time = time.time()
        start_mem = self._get_memory_mb()

        stage_data = {
            'stage': stage_name,
            'start_time': start_time,
        }

        try:
            yield stage_data
        finally:
            end_time = time.time()
            end_mem = self._get_memory_mb()
            stage_data.update({
                'end_time': end_time,
                'duration_ms': (end_time - start_time) * 1000,
                'memory_delta_mb': end_mem - start_mem,
            })
            self._stages.append(stage_data)

    def _get_memory_mb(self) -> float:
        try:
            import psutil
            return psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024)
        except Exception:
            return 0

    def get_report(self) -> Dict[str, Any]:
        total_duration = sum(s.get('duration_ms', 0) for s in self._stages)
        return {
            'stages': self._stages,
            'total_duration_ms': total_duration,
            'stage_breakdown': [
                {
                    'stage': s['stage'],
                    'duration_ms': s.get('duration_ms', 0),
                    'percentage': (s.get('duration_ms', 0) / total_duration * 100) if total_duration > 0 else 0,
                }
                for s in self._stages
            ],
        }

    def clear(self):
        self._stages.clear()


class TempFileTracker:
    """Track temporary file creation and cleanup during operations"""

    def __init__(self):
        self._created = []
        self._deleted = []

    @contextmanager
    def track(self, prefix: str = 'pdfworld_'):
        """Track temp file creation"""
        temp_dir = tempfile.mkdtemp(prefix=prefix)
        self._created.append(temp_dir)

        try:
            yield temp_dir
        finally:
            if os.path.exists(temp_dir):
                shutil.rmtree(temp_dir, ignore_errors=True)
                self._deleted.append(temp_dir)

    def get_report(self) -> Dict[str, Any]:
        remaining = [d for d in self._created if d not in self._deleted]
        return {
            'created': len(self._created),
            'deleted': len(self._deleted),
            'remaining': len(remaining),
            'remaining_paths': remaining,
        }


# Global instances
memory_profiler = MemoryProfiler()
disk_io_profiler = DiskIOProfiler()
conversion_profiler = ConversionProfiler()
temp_file_tracker = TempFileTracker()
