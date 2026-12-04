import React from 'react';
import { PopularServicesSection } from './PopularServicesSection';
import { ServiceItem } from '../types';

interface ServicesSectionProps {
  onSelectService?: (service: ServiceItem) => void;
  onGetQuoteForService?: (service: ServiceItem) => void;
  onOpenQuoteModal?: (serviceName?: string) => void;
  onNavigate?: (path: string) => void;
  headingAs?: 'h1' | 'h2';
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  onOpenQuoteModal = () => {},
  onNavigate,
  headingAs = 'h2'
}) => {
  return (
    <div id="services">
      <PopularServicesSection 
        onOpenQuoteModal={onOpenQuoteModal} 
        onNavigate={onNavigate} 
        headingAs={headingAs}
      />
    </div>
  );
};

export default ServicesSection;
