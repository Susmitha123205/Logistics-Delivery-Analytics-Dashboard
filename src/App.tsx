import { useRef, useState } from 'react';
import { BarChart3, Download, Menu, Package, Sparkles, Upload } from 'lucide-react';
import { AIInsightsView } from './components/AIInsightsView';
import { AnalyticsView } from './components/AnalyticsView';
import { EmptyDatasetView } from './components/EmptyDatasetView';
import { OverviewView } from './components/OverviewView';
import { SectionEmptyState } from './components/SectionEmptyState';
import { ShipmentsView } from './components/ShipmentsView';
import { NavTab, Sidebar } from './components/Sidebar';
import { UploadQualityView } from './components/UploadQualityView';
import type { AIInsightResponse, DatasetAnalytics } from './types/logistics';
import { exportAnalyticsCsv, parseLogisticsCsv } from './utils/analytics';

const TAB_LABELS: Record<NavTab, string> = {
  overview: 'Overview',
  upload: 'Upload & Quality',
  analytics: 'Analytics',
  shipments: 'Shipments',
  insights: 'AI Insights',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [analytics, setAnalytics] = useState<DatasetAnalytics | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  const [cachedInsights, setCachedInsights] = useState<AIInsightResponse | null>(null);
  const [cachedInsightsAt, setCachedInsightsAt] = useState<string | null>(null);
  const [datasetVersion, setDatasetVersion] = useState(0);

  const headerFileInputRef = useRef<HTMLInputElement | null>(null);

  const processCsvText = (csvText: string, filename: string, isSample: boolean) => {
    setUploadError(null);
    const result = parseLogisticsCsv(csvText, filename, isSample);
    if (result.error || !result.analytics) {
      setUploadError(result.error ?? 'Failed to parse CSV file.');
      return;
    }
    setAnalytics(result.analytics);
    setDatasetVersion((v) => v + 1);
    // Reset AI insights so stale insights from a previous dataset are never shown
    setCachedInsights(null);
    setCachedInsightsAt(null);
  };

  const handleFileSelected = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
      setUploadError('Please select a valid .csv file.');
      return;
    }
    try {
      const text = await file.text();
      processCsvText(text, file.name, false);
    } catch {
      setUploadError('Could not read the selected file. Please try again.');
    }
  };

  const handleLoadSample = async () => {
    setLoadingSample(true);
    setUploadError(null);
    try {
      const response = await fetch('/api/sample-csv');
      if (!response.ok) {
        throw new Error('Unable to load sample CSV file from server.');
      }
      const csvText = await response.text();
      processCsvText(csvText, 'sample_logistics_orders.csv', true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to load sample dataset.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleClearDataset = () => {
    setAnalytics(null);
    setCachedInsights(null);
    setCachedInsightsAt(null);
    setUploadError(null);
  };

  const renderMainContent = () => {
    if (!analytics) {
      if (activeTab === 'analytics') {
        return (
          <SectionEmptyState
            title="Analytics"
            description="Upload a logistics CSV file to dynamically calculate KPIs and render interactive performance charts."
            features={[
              'Total, delivered, and delayed orders',
              'On-time delivery % & avg delivery time',
              'City-wise delivery performance',
              'Delivery partner performance',
              'Monthly delivery trends',
              'Shipping cost analysis',
            ]}
            icon={BarChart3}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            loadingSample={loadingSample}
            error={uploadError}
          />
        );
      }
      if (activeTab === 'shipments') {
        return (
          <SectionEmptyState
            title="Shipments"
            description="Upload a CSV file to browse, search, sort, filter, and export individual shipment records."
            features={[
              'Search by Order ID, city, warehouse, or partner',
              'Filter by status, city, hub, and carrier',
              'Sort across costs, dates, and transit days',
              'Inspect full row details in a side drawer',
            ]}
            icon={Package}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            loadingSample={loadingSample}
            error={uploadError}
          />
        );
      }
      if (activeTab === 'insights') {
        return (
          <SectionEmptyState
            title="AI Insights"
            description="Upload a CSV dataset first so AI insights can be generated strictly from your calculated logistics metrics."
            features={[
              'Cities with the highest delivery delays',
              'Best and worst delivery partner comparisons',
              'Shipping cost drivers & anomalies',
              'Operational bottlenecks & recommendations',
            ]}
            icon={Sparkles}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
            loadingSample={loadingSample}
            error={uploadError}
          />
        );
      }
      return (
        <EmptyDatasetView
          onFileSelected={handleFileSelected}
          onLoadSample={handleLoadSample}
          loadingSample={loadingSample}
          error={uploadError}
        />
      );
    }

    if (activeTab === 'overview') {
      return <OverviewView analytics={analytics} onNavigate={setActiveTab} />;
    }
    if (activeTab === 'upload') {
      return (
        <UploadQualityView
          key={`upload-${datasetVersion}`}
          analytics={analytics}
          onFileSelected={handleFileSelected}
          onLoadSample={handleLoadSample}
          loadingSample={loadingSample}
          error={uploadError}
        />
      );
    }
    if (activeTab === 'analytics') {
      return <AnalyticsView key={`analytics-${datasetVersion}`} analytics={analytics} />;
    }
    if (activeTab === 'shipments') {
      return <ShipmentsView key={`shipments-${datasetVersion}`} analytics={analytics} />;
    }
    return (
      <AIInsightsView
        key={`insights-${datasetVersion}`}
        analytics={analytics}
        cachedInsights={cachedInsights}
        cachedAt={cachedInsightsAt}
        onInsightsGenerated={(insights, generatedAt) => {
          setCachedInsights(insights);
          setCachedInsightsAt(generatedAt);
        }}
      />
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        quality={analytics?.quality ?? null}
        onClearDataset={handleClearDataset}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-medium text-slate-500 hidden sm:inline">LogiPulse</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{TAB_LABELS[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <input
              ref={headerFileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = '';
              }}
            />

            {analytics && (
              <button
                type="button"
                onClick={() =>
                  exportAnalyticsCsv(
                    analytics.records.filter((r) => !r.isDuplicate),
                    `cleaned_${analytics.quality.filename}`
                  )
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export CSV
              </button>
            )}

            <button
              type="button"
              onClick={() => headerFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-brand-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload CSV
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1440px] w-full mx-auto">
          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}
