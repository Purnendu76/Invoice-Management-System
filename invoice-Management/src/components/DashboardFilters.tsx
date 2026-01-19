import React, { useState } from 'react';
import {
  Paper,
  Select,
  Button,
  Drawer,
  Stack,
  Badge,
} from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconX, IconFilter } from '@tabler/icons-react';

interface DashboardFiltersProps {
  project: string;
  setProject: (val: string) => void;
  projectOptions: string[];
  state: string;
  setState: (val: string) => void;
  stateOptions: string[];
  financialYear: string;
  setFinancialYear: (val: string) => void;
  financialYearOptions: { value: string; label: string }[];
  statusFilter: string[];
  setStatusFilter: (val: string[]) => void;
  statusOptionsList: { value: string; label: string }[];
  dateRange: [Date | null, Date | null];
  setDateRange: (val: [Date | null, Date | null]) => void;
  isFilterActive: boolean;
  onClearFilters: () => void;
  noWrap?: boolean;
  billCategory?: string;
  setBillCategory?: (val: string) => void;
  billCategoryOptions?: string[];
}

const DashboardFilters: React.FC<DashboardFiltersProps> = ({
  project,
  setProject,
  projectOptions,
  state,
  setState,
  stateOptions,
  financialYear,
  setFinancialYear,
  financialYearOptions,
  statusFilter,
  setStatusFilter,
  statusOptionsList,
  dateRange,
  setDateRange,
  isFilterActive,
  onClearFilters,
  noWrap = false,
  billCategory,
  setBillCategory,
  billCategoryOptions = [],
}) => {
  const [opened, { open, close }] = useDisclosure(false);
  const isMobile = useMediaQuery('(max-width: 768px)');
  
  // State to manually control DatePicker visibility
  const [pickerOpened, setPickerOpened] = useState(false);

  const FilterInputs = ({ mobile }: { mobile?: boolean }) => (
    <>
      <Select
        placeholder="Project"
        value={project === 'All Projects' ? '' : project}
        onChange={(val) => setProject(val || 'All Projects')}
        data={projectOptions.map((p) => ({
          value: p === 'All Projects' ? '' : p,
          label: p,
        }))}
        w={mobile ? "100%" : 130}
        size="sm"
        radius="md"
        clearable={project !== 'All Projects'}
        searchable
      />
      <Select
        placeholder="State"
        value={state === 'All States' ? '' : state}
        onChange={(val) => setState(val || 'All States')}
        data={stateOptions.map((s) => ({
          value: s === 'All States' ? '' : s,
          label: s,
        }))}
        w={mobile ? "100%" : 150}
        size="sm"
        radius="md"
        clearable={state !== 'All States'}
        searchable
      />
      <Select
        placeholder="Financial Year"
        value={financialYear === 'all' ? '' : financialYear}
        onChange={(val) => setFinancialYear(val || 'all')}
        data={financialYearOptions.map((opt) => ({
          value: opt.value === 'all' ? '' : opt.value,
          label: opt.label,
        }))}
        w={mobile ? "100%" : 180}
        size="sm"
        radius="md"
        clearable={financialYear !== 'all'}
      />
      {setBillCategory && (
        <Select
          placeholder="Bill Category"
          value={billCategory || ''}
          onChange={(val) => setBillCategory(val || '')}
          data={billCategoryOptions.map((c) => ({
            value: c,
            label: c || 'All Categories',
          }))}
          w={mobile ? "100%" : 150}
          size="sm"
          radius="md"
          clearable={!!billCategory}
          searchable
        />
      )}
      <Select
        placeholder="Status"
        value={statusFilter[0] === 'all' ? '' : statusFilter[0]}
        onChange={(val) => {
          if (!val || val === 'all' || val === '') setStatusFilter(['all']);
          else setStatusFilter([val]);
        }}
        data={statusOptionsList.map((opt) => ({
          value: opt.value === 'all' ? '' : opt.value,
          label: String(opt.label)
            .split(' ')
            .map(
              (word) =>
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            )
            .join(' '),
        }))}
        w={mobile ? "100%" : 150}
        size="sm"
        radius="md"
        clearable={statusFilter[0] !== 'all'}
      />
      
      {/* --- FIXED DATE PICKER INPUT --- */}
      <DatePickerInput
        type="range"
        value={dateRange}
        placeholder="Select Date Range"
        w={mobile ? "100%" : 180}
        size="sm"
        radius="md"
        clearable
        dropdownType="modal"
        maxDate={new Date(2100, 11, 31)}
        minDate={new Date(2000, 0, 1)}
        label={null}
        
        // 1. Disable default closing behavior
        closeOnChange={false}

        // 2. Manually control visibility (for both Modal and Popover modes)
        // This ensures the modal opens when 'pickerOpened' is true
        popoverProps={{
          opened: pickerOpened,
          onClose: () => setPickerOpened(false),
        }}
        modalProps={{
          opened: pickerOpened,
          onClose: () => setPickerOpened(false),
        }}

        // 3. Open on interaction
        onClick={() => setPickerOpened(true)}
        onFocus={() => setPickerOpened(true)}

        // 4. Custom Change Logic
        onChange={(val) => {
          // Update the data
          setDateRange(val as [Date | null, Date | null]);
          
          // Check if we have both Start and End dates
          if (val[0] && val[1]) {
            setPickerOpened(false); // Close ONLY if range is complete
          }
        }}
      />

      {/* --- CLEAR BUTTON --- */}
      {mobile ? (
        <Button
           variant="light"
           color="red"
           fullWidth
           onClick={() => {
             onClearFilters();
             close();
           }}
           disabled={!isFilterActive}
           leftSection={<IconX size={16} />}
        >
           Clear All Filters
        </Button>
      ) : (
        <Button
          variant="subtle"
          style={isFilterActive ? { backgroundColor: "#f26d6d", display: "block" } : {display: "none" }}
          color="white"
          size="xs"
          radius="md"
          disabled={!isFilterActive} 
          onClick={onClearFilters}
        >
          <IconX size={16} style={{ color: 'white' }} />
        </Button>
      )}
    </>
  );

  if (isMobile) {
    return (
      <>
        <Button 
          variant="default" 
          onClick={open} 
          leftSection={<IconFilter size={16} />}
          fullWidth={false}
          style={{ position: 'relative' }}
        >
          Filters
          {isFilterActive && (
             <Badge size="xs" circle color="red" style={{ position: 'absolute', top: -5, right: -5 }}>
               !
             </Badge>
          )}
        </Button>

        <Drawer 
          opened={opened} 
          onClose={close} 
          title="Filter Dashboard" 
          position="bottom" 
          size="auto"
          padding="md"
        >
          <Stack gap="md" pb="xl">
            <FilterInputs mobile />
          </Stack>
        </Drawer>
      </>
    );
  }

  return (
    <Paper
      shadow="0"
      radius="md"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: noWrap ? 'nowrap' : 'wrap',
      }}
    >
      <FilterInputs />
    </Paper>
  );
};

export default DashboardFilters;
