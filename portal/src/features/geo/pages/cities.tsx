import { useCallback, useMemo, useState } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

import { AutoFilters, type FilterSchema } from "@/components/filters/AutoFilters";
import { useFilterController } from "@/components/filters/useFilterController";

import { getCityColumns } from "../components/city-column";
import { CityFormDialog } from "../components/city-dialog";
import { CityHexModal } from "../components/city-hex-modal";
import { useCountries, useStates, useCities, useSetCityActive, useDeleteCity, useCityTypes } from "../hooks";
import type { City } from "../types";

export default function CitiesTab() {
  const controller = useFilterController();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCity, setEditingCity] = useState<City | null>(null);
  const [hexModalCity, setHexModalCity] = useState<City | null>(null);

  const page = Number(controller.applied.page) || 1;
  const countryId = (controller.applied.countryId as string) || undefined;
  const stateId = (controller.applied.stateId as string) || undefined;
  const cityTypeId = (controller.applied.cityTypeId as string) || undefined;
  const search = (controller.applied.search as string) || undefined;

  const { data: countriesData } = useCountries({ page: 1, limit: 100 });
  const countries = countriesData?.MESSAGE ?? [];

  const { data: statesData } = useStates({ countryId, limit: 100 });
  const states = statesData?.MESSAGE ?? [];

  const { data: cityTypesData } = useCityTypes({ limit: 100 });
  const cityTypes = cityTypesData?.MESSAGE ?? [];

  const { data, isLoading, isFetching, isError, refetch } = useCities({
    countryId,
    stateId,
    cityTypeId,
    search,
    page,
    limit: 20,
  });
  const hasLoadError = isError && !data;
  const setActiveMutation = useSetCityActive();
  const deleteMutation = useDeleteCity();

  const countriesMap = useMemo(() => {
    return new Map(countries.map((country) => [country.id, country]));
  }, [countries]);

  const statesMap = useMemo(() => {
    const map = new Map<string, string>();
    states.forEach((s) => map.set(s.id, s.name));
    return map;
  }, [states]);

  const filterSchema: FilterSchema = useMemo(
    () => ({
      search: {
        label: "Search",
        operator: "equals",
        type: "text",
        field: "search",
        placeholder: "Search cities by name...",
      },
      countryId: {
        label: "Country",
        operator: "equals",
        type: "select",
        field: "countryId",
        placeholder: "All Countries",
        options: countries.map((c) => ({ label: c.name, value: c.id })),
      },
      stateId: {
        label: "State",
        operator: "equals",
        type: "select",
        field: "stateId",
        placeholder: countryId ? "All States" : "Select a country first",
        options: states.map((s) => ({ label: s.name, value: s.id })),
      },
      cityTypeId: {
        label: "City Tier",
        operator: "equals",
        type: "select",
        field: "cityTypeId",
        placeholder: "All City Tiers",
        options: cityTypes.map((t) => ({ label: `${t.name} (${t.code})`, value: t.id })),
      },
    }),
    [countries, states, cityTypes, countryId],
  );

  const handleAdd = useCallback(() => {
    setEditingCity(null);
    setIsDialogOpen(true);
  }, []);

  const handleEdit = useCallback((city: City) => {
    setEditingCity(city);
    setIsDialogOpen(true);
  }, []);

  const handleViewHex = useCallback((city: City) => {
    setHexModalCity(city);
  }, []);

  const handleToggleActive = useCallback(
    (city: City) => {
      setActiveMutation.mutate({ id: city.id, isActive: !city.isActive });
    },
    [setActiveMutation],
  );

  const handleDelete = useCallback(
    (city: City) => {
      deleteMutation.mutate(city.id);
    },
    [deleteMutation],
  );

  const columns = useMemo(
    () =>
      getCityColumns({
        countriesMap,
        statesMap,
        onEdit: handleEdit,
        onToggleActive: handleToggleActive,
        onViewHex: handleViewHex,
        onDelete: handleDelete,
      }),
    [countriesMap, statesMap, handleEdit, handleToggleActive, handleViewHex, handleDelete],
  );

  const handlePageChange = (pageIndex: number) => {
    controller.apply({ page: pageIndex + 1 });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Operational Cities &amp; Service Areas</h3>
          {data && <p className="text-xs text-muted-foreground">{data.COUNT ?? data.MESSAGE.length} operational cities configured with geographic boundaries and H3 coverage.</p>}
        </div>
        <Button onClick={handleAdd} size="sm" className="gap-2 cursor-pointer">
          <Plus className="h-4 w-4" /> Add Operational City
        </Button>
      </div>

      <AutoFilters
        schema={filterSchema}
        controller={controller}
        isFetching={isLoading}
        compact
        className="border-none shadow-none bg-accent/20"
      />

      {hasLoadError ? (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-md border p-4">
          <p className="text-sm text-destructive">Couldn’t load cities and service areas.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
            {isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={data?.MESSAGE ?? []}
          pageCount={data?.PAGINATION?.totalPages || 0}
          pageIndex={page - 1}
          onPageChange={handlePageChange}
          isLoading={isLoading}
          isFetching={isFetching}
        />
      )}

      <CityFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        city={editingCity}
        countries={countries}
        defaultCountryId={countryId}
        defaultStateId={stateId}
      />

      <CityHexModal
        open={Boolean(hexModalCity)}
        onOpenChange={(open) => {
          if (!open) setHexModalCity(null);
        }}
        city={hexModalCity}
        stateName={hexModalCity ? statesMap.get(hexModalCity.stateId) : undefined}
        countryName={hexModalCity ? countriesMap.get(hexModalCity.countryId)?.name : undefined}
      />
    </div>
  );
}
