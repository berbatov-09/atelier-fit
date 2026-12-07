import rawSeed from "@/data/sizing-seed.json";
import type {
  BrandRow,
  Category,
  Gender,
  SizeChartRow,
  SizeEntryRow,
  SizingDatabase,
} from "./types";

export interface ChartBundle {
  brand: BrandRow;
  chart: SizeChartRow;
  entries: SizeEntryRow[];
}

/**
 * Abstract repository interface mirroring relational SQL queries:
 *   SELECT ... FROM brands
 *   JOIN size_charts ON size_charts.brand_id = brands.id
 *   JOIN size_entries ON size_entries.size_chart_id = size_charts.id
 *
 * Swap `JsonSizingRepository` with a Supabase / PostgreSQL implementation
 * without changing the matching engine, API route, or frontend UI.
 */
export interface SizingRepository {
  getAllBrands(): Promise<BrandRow[]>;
  getChartBundles(gender: Gender, category: Category): Promise<ChartBundle[]>;
}

const seedDb = rawSeed as SizingDatabase;

class JsonSizingRepository implements SizingRepository {
  private readonly brandsById: Map<string, BrandRow>;
  private readonly entriesByChartId: Map<string, SizeEntryRow[]>;

  constructor(private readonly db: SizingDatabase) {
    this.brandsById = new Map(db.brands.map((brand) => [brand.id, brand]));
    this.entriesByChartId = new Map();

    for (const entry of db.size_entries) {
      const list = this.entriesByChartId.get(entry.size_chart_id) ?? [];
      list.push(entry);
      this.entriesByChartId.set(entry.size_chart_id, list);
    }

    for (const list of this.entriesByChartId.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order);
    }
  }

  async getAllBrands(): Promise<BrandRow[]> {
    return [...this.db.brands];
  }

  async getChartBundles(
    gender: Gender,
    category: Category
  ): Promise<ChartBundle[]> {
    const matchingCharts = this.db.size_charts.filter(
      (chart) => chart.gender === gender && chart.category === category
    );

    const bundles: ChartBundle[] = [];
    for (const chart of matchingCharts) {
      const brand = this.brandsById.get(chart.brand_id);
      if (!brand) continue;
      const entries = this.entriesByChartId.get(chart.id) ?? [];
      if (entries.length === 0) continue;
      bundles.push({ brand, chart, entries });
    }

    return bundles;
  }
}

export const sizingRepository: SizingRepository = new JsonSizingRepository(seedDb);
