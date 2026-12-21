import {
  ALL_VALUE,
  FilterSelect,
  toFilterOptions,
} from "@/components/shared/filter-select";
import type { AgentFilterOptions } from "@/lib/api";

/** Filter state for the agent directory (`"all"` means no filter). */
export interface AgentListFilters {
  search: string;
  province: string;
  district: string;
  status: string;
  compliance: string;
  tcUserId: string;
  /** Admin/Ops only: who already has a portal login. */
  portalAccount: string;
  page: number;
}

export const INITIAL_AGENT_FILTERS: AgentListFilters = {
  search: "",
  province: ALL_VALUE,
  district: ALL_VALUE,
  status: ALL_VALUE,
  compliance: ALL_VALUE,
  tcUserId: ALL_VALUE,
  portalAccount: ALL_VALUE,
  page: 1,
};

const PORTAL_OPTIONS = [
  { value: "none", label: "Needs portal account" },
  { value: "has", label: "Has portal account" },
];

const COMPLIANCE_OPTIONS = [
  { value: "green", label: "Compliant" },
  { value: "yellow", label: "Due soon" },
  { value: "red", label: "Overdue" },
];

interface AgentFiltersProps {
  filters: AgentListFilters;
  options: AgentFilterOptions;
  /** TC users only see their own agents, so the coordinator filter is hidden. */
  hideCoordinator: boolean;
  /** Admin/Ops see who still needs a portal login. */
  showPortalFilter?: boolean;
  onChange: (patch: Partial<AgentListFilters>) => void;
}

/** Select filters shown inside the agent directory filter bar. */
export function AgentFilters({
  filters,
  options,
  hideCoordinator,
  showPortalFilter = false,
  onChange,
}: AgentFiltersProps) {
  return (
    <>
      <FilterSelect
        value={filters.province}
        onChange={(province) => onChange({ province, district: ALL_VALUE })}
        placeholder="Province"
        allLabel="All provinces"
        options={toFilterOptions(options.provinces)}
      />
      <FilterSelect
        value={filters.district}
        onChange={(district) => onChange({ district })}
        placeholder="District"
        allLabel="All districts"
        options={toFilterOptions(options.districts)}
        widthClass="w-[150px]"
      />
      <FilterSelect
        value={filters.status}
        onChange={(status) => onChange({ status })}
        placeholder="Status"
        allLabel="All statuses"
        options={toFilterOptions(options.statuses)}
      />
      <FilterSelect
        value={filters.compliance}
        onChange={(compliance) => onChange({ compliance })}
        placeholder="Compliance"
        allLabel="All compliance"
        options={COMPLIANCE_OPTIONS}
        widthClass="w-[140px]"
      />
      {showPortalFilter ? (
        <FilterSelect
          value={filters.portalAccount}
          onChange={(portalAccount) => onChange({ portalAccount })}
          placeholder="Portal login"
          allLabel="Any portal login"
          options={PORTAL_OPTIONS}
          widthClass="w-[190px]"
        />
      ) : null}
      {hideCoordinator ? null : (
        <FilterSelect
          value={filters.tcUserId}
          onChange={(tcUserId) => onChange({ tcUserId })}
          placeholder="Coordinator"
          allLabel="All coordinators"
          options={options.coordinators.map((coordinator) => ({
            value: coordinator.id,
            label: coordinator.name,
          }))}
          widthClass="w-[180px]"
        />
      )}
    </>
  );
}
